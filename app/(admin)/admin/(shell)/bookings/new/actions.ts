"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { computePricing, type PricingExtras } from "@/lib/pricing";
import { getBookingBufferMinutes } from "@/lib/settings";
import { randomBytes } from "node:crypto";

function makeReference(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "FD";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function previewManualBookingPricing(input: {
  vehicleId: string;
  pickupLocationId: string;
  returnLocationId: string;
  pickupDateIso: string;
  pickupTime: string;
  returnDateIso: string;
  returnTime: string;
  extras?: PricingExtras;
}): Promise<
  | {
      ok: true;
      days: number;
      dailyRate: number;
      baseAmount: number;
      lengthDiscount: number;
      extrasAmount: number;
      oneWayFee: number;
      outOfHoursFee: number;
      gstAmount: number;
      total: number;
      breakdown: { label: string; amount: number }[];
    }
  | { ok: false; error: string }
> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const [vehicle, pickupLoc, returnLoc] = await Promise.all([
    prisma.vehicle.findUnique({ where: { id: input.vehicleId }, include: { category: true } }),
    prisma.location.findUnique({ where: { id: input.pickupLocationId } }),
    prisma.location.findUnique({ where: { id: input.returnLocationId } }),
  ]);
  if (!vehicle || !pickupLoc || !returnLoc) {
    return { ok: false, error: "Invalid vehicle or location." };
  }

  if (!input.pickupDateIso || !input.returnDateIso) {
    return { ok: false, error: "Select pickup and return dates." };
  }

  const pickupAt = nzDateTimeToUtc(input.pickupDateIso, input.pickupTime || "09:00");
  const returnAt = nzDateTimeToUtc(input.returnDateIso, input.returnTime || "09:00");
  if (returnAt <= pickupAt) {
    return { ok: false, error: "Return date/time must be after pickup." };
  }

  const pricing = await computePricing({
    vehicle: {
      dailyRate: vehicle.dailyRate,
      oneWayEligible: vehicle.oneWayEligible,
      categorySlug: vehicle.category.slug,
    },
    pickupDate: pickupAt,
    returnDate: returnAt,
    pickupLocationId: pickupLoc.id,
    returnLocationId: returnLoc.id,
    pickupLocationName: pickupLoc.name,
    returnLocationName: returnLoc.name,
    insuranceTierId: null,
    extras: (input.extras ?? []).filter((e) => e.quantity > 0),
    promoCode: null,
    customerId: null,
    hasSecondDriver: false,
    now: new Date(),
  });

  return {
    ok: true,
    days: pricing.days,
    dailyRate: vehicle.dailyRate,
    baseAmount: pricing.baseAmount,
    lengthDiscount: pricing.lengthDiscount,
    extrasAmount: pricing.extrasAmount,
    oneWayFee: pricing.oneWayFee,
    outOfHoursFee: pricing.outOfHoursFee,
    gstAmount: pricing.gstAmount,
    total: pricing.total,
    breakdown: pricing.breakdown,
  };
}

export async function createManualBooking(input: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  vehicleId: string;
  pickupLocationId: string;
  returnLocationId: string;
  pickupDateIso: string;
  pickupTime: string;
  returnDateIso: string;
  returnTime: string;
  extras?: PricingExtras;
  notesInternal?: string;
}): Promise<{ ok: true; id: string; reference: string } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  if (!input.customerName.trim()) return { ok: false, error: "Customer name is required." };
  if (!input.customerPhone.trim()) return { ok: false, error: "Customer phone is required." };

  const vehicle = await prisma.vehicle.findUnique({
    where: { id: input.vehicleId },
    include: { category: true },
  });
  if (!vehicle) return { ok: false, error: "Vehicle not found." };
  if (vehicle.archived) return { ok: false, error: "Vehicle is archived." };

  const pickupAt = nzDateTimeToUtc(input.pickupDateIso, input.pickupTime);
  const returnAt = nzDateTimeToUtc(input.returnDateIso, input.returnTime);
  if (returnAt <= pickupAt) return { ok: false, error: "Return must be after pickup." };

  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(pickupAt.getTime() - bufferMs);
  const expandedReturn = new Date(returnAt.getTime() + bufferMs);

  const conflict = await prisma.booking.findFirst({
    where: {
      vehicleId: input.vehicleId,
      status: { notIn: ["Cancelled"] },
      AND: [
        { pickupDate: { lt: expandedReturn } },
        { returnDate: { gt: expandedPickup } },
      ],
    },
    select: { reference: true },
  });
  if (conflict) {
    return { ok: false, error: `Vehicle already booked (${conflict.reference}, includes ${bufferMs / 60_000}min buffer).` };
  }

  const [pickupLoc, returnLoc] = await Promise.all([
    prisma.location.findUnique({ where: { id: input.pickupLocationId } }),
    prisma.location.findUnique({ where: { id: input.returnLocationId } }),
  ]);
  if (!pickupLoc || !returnLoc) return { ok: false, error: "Location not found." };

  const selectedExtras = (input.extras ?? []).filter((e) => e.quantity > 0);

  const pricing = await computePricing({
    vehicle: {
      dailyRate: vehicle.dailyRate,
      oneWayEligible: vehicle.oneWayEligible,
      categorySlug: vehicle.category.slug,
    },
    pickupDate: pickupAt,
    returnDate: returnAt,
    pickupLocationId: pickupLoc.id,
    returnLocationId: returnLoc.id,
    pickupLocationName: pickupLoc.name,
    returnLocationName: returnLoc.name,
    insuranceTierId: null,
    extras: selectedExtras,
    promoCode: null,
    customerId: null,
    hasSecondDriver: false,
    now: new Date(),
  });

  const extraRows =
    selectedExtras.length > 0
      ? await prisma.extra.findMany({
          where: { id: { in: selectedExtras.map((e) => e.extraId) }, active: true },
        })
      : [];

  const accessToken = randomBytes(24).toString("base64url");
  const reference = makeReference();

  const booking = await prisma.$transaction(async (tx) => {
    const created = await tx.booking.create({
      data: {
        reference,
        vehicleId: vehicle.id,
        categoryId: vehicle.categoryId,
        pickupLocationId: pickupLoc.id,
        returnLocationId: returnLoc.id,
        pickupDate: pickupAt,
        pickupTime: input.pickupTime,
        returnDate: returnAt,
        returnTime: input.returnTime,
        status: "Confirmed",
        source: "Manual",
        guestName: input.customerName.trim(),
        guestEmail: input.customerEmail.trim() || null,
        guestPhone: input.customerPhone.trim(),
        baseAmount: pricing.baseAmount,
        lengthDiscount: pricing.lengthDiscount,
        promoDiscount: 0,
        extrasAmount: pricing.extrasAmount,
        insuranceAmount: 0,
        oneWayFee: pricing.oneWayFee,
        outOfHoursFee: pricing.outOfHoursFee,
        gstAmount: pricing.gstAmount,
        totalAmount: pricing.total,
        appliedDiscountKind: pricing.appliedDiscountKind,
        appliedDiscountLabel: pricing.appliedDiscountLabel,
        appliedDiscountAmount: pricing.appliedDiscountAmount,
        notesInternal: input.notesInternal?.trim() || null,
        createdBy: auth.user.email,
        accessToken,
        accessTokenExpiresAt: new Date(Date.now() + 24 * 3_600_000),
      },
    });

    for (const sel of selectedExtras) {
      const row = extraRows.find((r) => r.id === sel.extraId);
      if (!row || row.name === "After-hours pickup") continue;
      const unitPrice = row.flatPrice
        ? row.flatPrice
        : (row.pricePerDay ?? 0) * pricing.days;
      const totalPrice = unitPrice * sel.quantity;
      await tx.bookingItem.create({
        data: {
          bookingId: created.id,
          extraId: row.id,
          quantity: sel.quantity,
          unitPrice,
          totalPrice,
        },
      });
    }

    return created;
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.create_manual",
    entity: "Booking",
    entityId: booking.id,
    after: { reference, vehicleId: vehicle.id, totalAmount: pricing.total },
  });

  revalidatePath("/admin/bookings");
  revalidatePath("/admin/calendar");
  revalidatePath("/admin");
  return { ok: true, id: booking.id, reference };
}

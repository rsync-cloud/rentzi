"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { computePricing, type PricingExtras } from "@/lib/pricing";
import { isBackdatedPickup, normalizeDriverRecord } from "@/lib/admin-booking-helpers";
import { findBookingConflict } from "@/lib/booking-conflicts";
import { getBookingBufferMinutes } from "@/lib/settings";
import { randomBytes } from "node:crypto";

export type DriverDetailsInput = {
  fullName: string;
  phone: string;
  email: string;
  licenseNumber: string;
  licenseExpiry: string;
};

export type ManualPaymentInput = {
  captureNow: boolean;
  method: "card" | "cash" | "bank_transfer" | "eftpos";
  amountCents?: number;
  referenceNote?: string;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_RE = /^\d{2}:\d{2}$/;

function parseValidNzDateTime(dateIso: string, timeStr: string): Date | null {
  if (!ISO_DATE_RE.test(dateIso) || !TIME_24H_RE.test(timeStr)) return null;
  const dt = nzDateTimeToUtc(dateIso, timeStr);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function makeReference(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "FD";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function previewManualBookingPricing(input: {
  categoryId: string;
  vehicleId?: string | null;
  pickupLocationId: string;
  returnLocationId: string;
  pickupDateIso: string;
  pickupTime: string;
  returnDateIso: string;
  returnTime: string;
  insuranceTierId?: string | null;
  hasSecondDriver?: boolean;
  additionalDriverCount?: number;
  extras?: PricingExtras;
}): Promise<
  | {
      ok: true;
      days: number;
      dailyRate: number;
      baseAmount: number;
      lengthDiscount: number;
      insuranceAmount: number;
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

  const [category, pickupLoc, returnLoc] = await Promise.all([
    prisma.vehicleCategory.findUnique({ where: { id: input.categoryId } }),
    prisma.location.findUnique({ where: { id: input.pickupLocationId } }),
    prisma.location.findUnique({ where: { id: input.returnLocationId } }),
  ]);
  if (!category || !pickupLoc || !returnLoc) {
    return { ok: false, error: "Invalid vehicle category or location." };
  }

  const pickupAt = parseValidNzDateTime(input.pickupDateIso, input.pickupTime || "09:00");
  const returnAt = parseValidNzDateTime(input.returnDateIso, input.returnTime || "09:00");
  if (!pickupAt || !returnAt) {
    return { ok: false, error: "Select valid pickup and return dates and times." };
  }
  if (returnAt <= pickupAt) {
    return { ok: false, error: "Return date/time must be after pickup." };
  }

  try {
  const pricing = await computePricing({
    vehicle: {
      dailyRate: category.defaultDailyRate,
      oneWayEligible: category.oneWayEligible,
      categorySlug: category.slug,
    },
    pickupDate: pickupAt,
    returnDate: returnAt,
    pickupLocationId: pickupLoc.id,
    returnLocationId: returnLoc.id,
    pickupLocationName: pickupLoc.name,
    returnLocationName: returnLoc.name,
    insuranceTierId: input.insuranceTierId || null,
    extras: (input.extras ?? []).filter((e) => e.quantity > 0),
    promoCode: null,
    customerId: null,
    hasSecondDriver: Boolean(input.hasSecondDriver) || (input.additionalDriverCount ?? 0) > 0,
    additionalDriverCount: input.additionalDriverCount ?? (input.hasSecondDriver ? 1 : 0),
    now: new Date(),
  });

  return {
    ok: true,
    days: pricing.days,
    dailyRate: category.defaultDailyRate,
    baseAmount: pricing.baseAmount,
    lengthDiscount: pricing.lengthDiscount,
    insuranceAmount: pricing.insuranceAmount,
    extrasAmount: pricing.extrasAmount,
    oneWayFee: pricing.oneWayFee,
    outOfHoursFee: pricing.outOfHoursFee,
    gstAmount: pricing.gstAmount,
    total: pricing.total,
    breakdown: pricing.breakdown,
  };
  } catch (err) {
    console.error("[previewManualBookingPricing] failed:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to calculate pricing.",
    };
  }
}

export async function createManualBooking(input: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  categoryId: string;
  vehicleId?: string | null;
  pickupLocationId: string;
  returnLocationId: string;
  pickupDateIso: string;
  pickupTime: string;
  returnDateIso: string;
  returnTime: string;
  insuranceTierId?: string | null;
  driver?: DriverDetailsInput;
  hasSecondDriver?: boolean;
  additionalDriverCount?: number;
  primaryDriverExtra?: {
    dob?: string | null;
    licenceCountry?: string | null;
    licenceClass?: string | null;
    address1?: string | null;
    city?: string | null;
    postcode?: string | null;
  };
  additionalDrivers?: Array<{
    firstName?: string;
    lastName?: string;
    fullName?: string;
    phone?: string;
    email?: string;
    licenceNumber?: string;
    licenceExpiry?: string;
    licenceCountry?: string;
    address1?: string;
    city?: string;
  }>;
  paymentMode?: "later" | "offline_pos" | "cash" | "bank_transfer" | "manual_adjustment";
  paymentReference?: string | null;
  paymentNotes?: string | null;
  secondDriver?: DriverDetailsInput;
  payment?: ManualPaymentInput;
  extras?: PricingExtras;
  notesInternal?: string;
}): Promise<{ ok: true; id: string; reference: string } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const primaryName = (input.driver?.fullName || input.customerName || "").trim();
  const primaryPhone = (input.driver?.phone || input.customerPhone || "").trim();
  const primaryEmail = (input.driver?.email || input.customerEmail || "").trim();

  if (!primaryName) return { ok: false, error: "Driver / customer name is required." };
  if (!primaryPhone) return { ok: false, error: "Driver / customer phone is required." };

  const category = await prisma.vehicleCategory.findUnique({
    where: { id: input.categoryId },
  });
  if (!category) return { ok: false, error: "Vehicle category not found." };

  let assignedVehicleId: string | null = null;
  if (input.vehicleId) {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: input.vehicleId },
      include: { category: true },
    });
    if (!vehicle) return { ok: false, error: "Selected vehicle not found." };
    if (vehicle.archived) return { ok: false, error: "Selected vehicle is archived." };
    if (vehicle.categoryId !== category.id) {
      return { ok: false, error: "Selected vehicle does not belong to the chosen category." };
    }
    assignedVehicleId = vehicle.id;
  }

  const pickupAt = parseValidNzDateTime(input.pickupDateIso, input.pickupTime);
  const returnAt = parseValidNzDateTime(input.returnDateIso, input.returnTime);
  if (!pickupAt || !returnAt) {
    return { ok: false, error: "Pickup and return dates and times are required." };
  }
  if (returnAt <= pickupAt) return { ok: false, error: "Return must be after pickup." };

  const bufferMinutes = await getBookingBufferMinutes();
  if (assignedVehicleId) {
    const conflict = await findBookingConflict({
      vehicleId: assignedVehicleId,
      pickupAt,
      returnAt,
    });
    if (conflict && !conflict.isExpiredDraft) {
      return {
        ok: false,
        error: `Vehicle already booked (${conflict.reference}, includes ${bufferMinutes}min buffer).`,
      };
    }
  }

  const [pickupLoc, returnLoc, tier] = await Promise.all([
    prisma.location.findUnique({ where: { id: input.pickupLocationId } }),
    prisma.location.findUnique({ where: { id: input.returnLocationId } }),
    input.insuranceTierId
      ? prisma.insuranceTier.findUnique({ where: { id: input.insuranceTierId } })
      : Promise.resolve(null),
  ]);
  if (!pickupLoc || !returnLoc) return { ok: false, error: "Location not found." };

  const hasSecond = Boolean(input.hasSecondDriver);
  const selectedExtras = (input.extras ?? []).filter((e) => e.quantity > 0);

  const pricing = await computePricing({
    vehicle: {
      dailyRate: category.defaultDailyRate,
      oneWayEligible: category.oneWayEligible,
      categorySlug: category.slug,
    },
    pickupDate: pickupAt,
    returnDate: returnAt,
    pickupLocationId: pickupLoc.id,
    returnLocationId: returnLoc.id,
    pickupLocationName: pickupLoc.name,
    returnLocationName: returnLoc.name,
    insuranceTierId: tier ? tier.id : null,
    extras: selectedExtras,
    promoCode: null,
    customerId: null,
    hasSecondDriver: hasSecond,
    additionalDriverCount: (() => {
      const rawExtra = (input as { additionalDrivers?: unknown[] }).additionalDrivers;
      if (Array.isArray(rawExtra) && rawExtra.length > 0) return rawExtra.length;
      return hasSecond ? 1 : 0;
    })(),
    now: new Date(),
  });

  const extraRows =
    selectedExtras.length > 0
      ? await prisma.extra.findMany({
          where: { id: { in: selectedExtras.map((e) => e.extraId) }, active: true },
        })
      : [];

  const shouldCapture = Boolean(input.payment?.captureNow);
  const rawCaptureAmount =
    typeof input.payment?.amountCents === "number" && Number.isFinite(input.payment.amountCents)
      ? Math.max(0, Math.round(input.payment.amountCents))
      : pricing.total;
  const capturedAmount = shouldCapture ? Math.min(pricing.total, rawCaptureAmount) : 0;

  if (shouldCapture && capturedAmount <= 0) {
    return { ok: false, error: "Enter a payment amount greater than $0.00 to capture payment." };
  }

  const paymentStatus =
    capturedAmount <= 0
      ? "unpaid"
      : capturedAmount >= pricing.total
        ? "paid_full"
        : "deposit_paid";

  const nameParts = (input.driver?.fullName || "").trim().split(/\s+/);
  const first = nameParts[0] || "";
  const last = nameParts.slice(1).join(" ") || "";
  const driverJson = {
    firstName: first || null,
    lastName: last || null,
    licenceNumber: input.driver?.licenseNumber?.trim() || null,
    licenceExpiry: input.driver?.licenseExpiry?.trim() || null,
    fullName: primaryName,
    phone: primaryPhone,
    email: primaryEmail || null,
    licenseNumber: input.driver?.licenseNumber?.trim() || null,
    licenseExpiry: input.driver?.licenseExpiry?.trim() || null,
    dob: input.primaryDriverExtra?.dob?.trim() || null,
    licenceCountry: input.primaryDriverExtra?.licenceCountry?.trim() || null,
    licenceClass: input.primaryDriverExtra?.licenceClass?.trim() || null,
    address1: input.primaryDriverExtra?.address1?.trim() || null,
    city: input.primaryDriverExtra?.city?.trim() || null,
    postcode: input.primaryDriverExtra?.postcode?.trim() || null,
  };

  const normalizedExtraDrivers = Array.isArray(input.additionalDrivers)
    ? input.additionalDrivers
        .filter((d) => Boolean(d && ((d.firstName || "").trim() || (d.lastName || "").trim() || (d.fullName || "").trim())))
        .map((d) => {
          const fn = (d.firstName || "").trim();
          const ln = (d.lastName || "").trim();
          const full = (d.fullName || (fn + " " + ln)).trim();
          return {
            firstName: fn || null,
            lastName: ln || null,
            fullName: full || null,
            phone: d.phone?.trim() || null,
            email: d.email?.trim() || null,
            licenceNumber: d.licenceNumber?.trim() || null,
            licenseNumber: d.licenceNumber?.trim() || null,
            licenceExpiry: d.licenceExpiry?.trim() || null,
            licenseExpiry: d.licenceExpiry?.trim() || null,
            licenceCountry: d.licenceCountry?.trim() || null,
            address1: d.address1?.trim() || null,
            city: d.city?.trim() || null,
          };
        })
    : [];

  const driver2Json =
    normalizedExtraDrivers.length > 0
      ? {
          ...normalizedExtraDrivers[0],
          _extraDrivers: normalizedExtraDrivers,
        }
      : hasSecond && input.secondDriver
        ? {
            fullName: input.secondDriver.fullName?.trim() || null,
            phone: input.secondDriver.phone?.trim() || null,
            email: input.secondDriver.email?.trim() || null,
            licenceNumber: input.secondDriver.licenseNumber?.trim() || null,
            licenseNumber: input.secondDriver.licenseNumber?.trim() || null,
            licenceExpiry: input.secondDriver.licenseExpiry?.trim() || null,
            licenseExpiry: input.secondDriver.licenseExpiry?.trim() || null,
          }
        : undefined;

  const extraNote = input.payment?.referenceNote?.trim();
  const mergedNotes = [input.notesInternal?.trim(), extraNote ? `Payment ref: ${extraNote}` : ""]
    .filter(Boolean)
    .join(" - ") || null;

  const accessToken = randomBytes(24).toString("base64url");
  const reference = makeReference();

  if (isBackdatedPickup(pickupAt)) {
    return { ok: false, error: "Pickup date and time cannot be in the past." };
  }

  // Link or create a Customer record by phone (matching web checkout)
  let customerId: string | null = null;
  if (primaryPhone) {
    const existingCustomer = await prisma.customer.findFirst({
      where: { phone: primaryPhone },
    });
    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else {
      const nameParts = (primaryName ?? "").trim().split(/\s+/).filter(Boolean);
      const firstName = nameParts[0] || "Guest";
      const lastName = nameParts.slice(1).join(" ") || "-";
      const createdCustomer = await prisma.customer.create({
        data: {
          firstName,
          lastName,
          phone: primaryPhone,
        },
      });
      customerId = createdCustomer.id;
    }
  }

  const booking = await prisma.booking.create({
    data: {
      reference,
      customerId,
      vehicleId: assignedVehicleId,
      categoryId: category.id,
      pickupLocationId: pickupLoc.id,
      returnLocationId: returnLoc.id,
      pickupDate: pickupAt,
      pickupTime: input.pickupTime,
      returnDate: returnAt,
      returnTime: input.returnTime,
      status: "Confirmed",
      source: "Manual",
      insuranceTierId: tier ? tier.id : null,
      guestName: primaryName,
      guestEmail: primaryEmail || null,
      guestPhone: primaryPhone,
      hasSecondDriver: hasSecond,
      driverJson,
      driver2Json,
      baseAmount: pricing.baseAmount,
      lengthDiscount: pricing.lengthDiscount,
      promoDiscount: 0,
      extrasAmount: pricing.extrasAmount,
      insuranceAmount: pricing.insuranceAmount,
      oneWayFee: pricing.oneWayFee,
      outOfHoursFee: pricing.outOfHoursFee,
      gstAmount: pricing.gstAmount,
      totalAmount: pricing.total,
      paidAmount: capturedAmount,
      depositPaidAmount: paymentStatus === "deposit_paid" ? capturedAmount : 0,
      paymentStatus,
      appliedDiscountKind: pricing.appliedDiscountKind,
      appliedDiscountLabel: pricing.appliedDiscountLabel,
      appliedDiscountAmount: pricing.appliedDiscountAmount,
      notesInternal: mergedNotes,
      createdBy: auth.user.email,
      accessToken,
      accessTokenExpiresAt: new Date(Date.now() + 24 * 3_600_000),
    },
  });

  const childOps = [];
  for (const sel of selectedExtras) {
    const row = extraRows.find((r) => r.id === sel.extraId);
    if (!row || row.name === "After-hours pickup / drop-off") continue;
    const unitPrice = row.flatPrice
      ? row.flatPrice
      : (row.pricePerDay ?? 0) * pricing.days;
    const totalPrice = unitPrice * sel.quantity;
    childOps.push(
      prisma.bookingItem.create({
        data: {
          bookingId: booking.id,
          extraId: row.id,
          quantity: sel.quantity,
          unitPrice,
          totalPrice,
        },
      }),
    );
  }

  if (shouldCapture && capturedAmount > 0 && input.payment) {
    const method = input.payment.method || "card";
    const extId = `manual_${method}_${Date.now()}_${randomBytes(3).toString("hex")}`;
    childOps.push(
      prisma.payment.create({
        data: {
          bookingId: booking.id,
          stripeIntentId: extId,
          amount: capturedAmount,
          currency: "nzd",
          status: "succeeded",
          method,
        },
      }),
    );
  }

  if (childOps.length > 0) {
    await prisma.$transaction(childOps);
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.create_manual",
    entity: "Booking",
    entityId: booking.id,
    after: {
      reference,
      categoryId: category.id,
      vehicleId: assignedVehicleId,
      insuranceTierId: tier?.id ?? null,
      totalAmount: pricing.total,
      paidAmount: capturedAmount,
      paymentStatus,
    },
  });

  revalidatePath("/admin/bookings");
  revalidatePath("/admin/bookings/unallocated");
  revalidatePath("/admin/calendar");
  revalidatePath("/admin");
  return { ok: true, id: booking.id, reference };
}

void normalizeDriverRecord;

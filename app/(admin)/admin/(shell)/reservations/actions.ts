"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { getBookingBufferMinutes, getMaxBookingWindowDays } from "@/lib/settings";
import { findBookingConflict } from "@/lib/booking-conflicts";
import { computePricing } from "@/lib/pricing";

export async function updateReservationScheduleAndVehicle(input: {
  bookingId: string;
  vehicleId: string;
  pickupLocationId?: string;
  returnLocationId?: string;
  pickupDateIso: string;
  pickupTime: string;
  returnDateIso: string;
  returnTime: string;
  recalculatePricing?: boolean;
  notesInternal?: string;
  reason?: string;
}): Promise<{ ok: true; totalAmount: number } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: {
      vehicle: true,
      pickupLocation: true,
      returnLocation: true,
      items: true,
    },
  });
  if (!booking) return { ok: false, error: "Reservation not found." };

  if (
    booking.status === "Cancelled" ||
    booking.status === "Closed" ||
    booking.status === "Returned"
  ) {
    return { ok: false, error: `Cannot modify a ${booking.status} reservation.` };
  }

  const targetVehicle = await prisma.vehicle.findUnique({
    where: { id: input.vehicleId },
    include: { category: true },
  });
  if (!targetVehicle || targetVehicle.archived) {
    return { ok: false, error: "Selected vehicle is unavailable or archived." };
  }

  if (
    booking.status === "Hired" &&
    booking.vehicleId &&
    booking.vehicleId !== targetVehicle.id
  ) {
    return { ok: false, error: "Cannot reassign vehicles while a reservation is actively Hired." };
  }

  let newPickup: Date;
  let newReturn: Date;
  try {
    newPickup = nzDateTimeToUtc(input.pickupDateIso, input.pickupTime);
    newReturn = nzDateTimeToUtc(input.returnDateIso, input.returnTime);
  } catch {
    return { ok: false, error: "Invalid date or time format." };
  }

  if (newReturn <= newPickup) {
    return { ok: false, error: "Return date/time must be after pickup." };
  }

  const pickupChanged =
    Math.abs(newPickup.getTime() - booking.pickupDate.getTime()) > 60_000;
  if (booking.status === "Hired" && pickupChanged) {
    return {
      ok: false,
      error: "Cannot change pickup date/time on an active Hired booking—only return date/time can be extended.",
    };
  }

  if (booking.status !== "Hired" && pickupChanged && newPickup < new Date()) {
    return { ok: false, error: "Pickup cannot be scheduled in the past." };
  }

  const maxWindow = await getMaxBookingWindowDays();
  const maxReturn = new Date(newPickup.getTime() + maxWindow * 86_400_000);
  if (newReturn > maxReturn) {
    return { ok: false, error: `Duration exceeds maximum booking window (${maxWindow} days).` };
  }

  const conflict = await findBookingConflict({
    vehicleId: targetVehicle.id,
    pickupAt: newPickup,
    returnAt: newReturn,
    excludeBookingId: booking.id,
  });
  if (conflict && !conflict.isExpiredDraft) {
    return {
      ok: false,
      error: `Conflicts with booking ${conflict.reference} on ${targetVehicle.rego} (includes ${await getBookingBufferMinutes()}min turnaround buffer).`,
    };
  }

  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(newPickup.getTime() - bufferMs);
  const expandedReturn = new Date(newReturn.getTime() + bufferMs);

  const blockConflict = await prisma.vehicleBlock.findFirst({
    where: {
      vehicleId: targetVehicle.id,
      AND: [
        { startDate: { lt: expandedReturn } },
        { endDate: { gt: expandedPickup } },
      ],
    },
    select: { reason: true },
  });
  if (blockConflict) {
    return {
      ok: false,
      error: `${targetVehicle.rego} has a maintenance/workshop block: ${blockConflict.reason}.`,
    };
  }

  const pickupLocationId = input.pickupLocationId || booking.pickupLocationId;
  const returnLocationId = input.returnLocationId || booking.returnLocationId;
  const [pickupLoc, returnLoc] = await Promise.all([
    prisma.location.findUnique({ where: { id: pickupLocationId } }),
    prisma.location.findUnique({ where: { id: returnLocationId } }),
  ]);
  if (!pickupLoc || !returnLoc) {
    return { ok: false, error: "Invalid pickup or return location." };
  }

  let pricingUpdate: Record<string, unknown> = {};
  let nextTotal = booking.totalAmount;

  if (input.recalculatePricing !== false) {
    const pricing = await computePricing({
      vehicle: {
        dailyRate: targetVehicle.category.defaultDailyRate,
        oneWayEligible: targetVehicle.oneWayEligible,
        categorySlug: targetVehicle.category.slug,
      },
      pickupDate: newPickup,
      returnDate: newReturn,
      pickupLocationId: pickupLoc.id,
      returnLocationId: returnLoc.id,
      pickupLocationName: pickupLoc.name,
      returnLocationName: returnLoc.name,
      insuranceTierId: booking.insuranceTierId,
      extras: booking.items.map((i) => ({ extraId: i.extraId, quantity: i.quantity })),
      promoCode: booking.promoCode,
      customerId: booking.customerId,
      hasSecondDriver: booking.hasSecondDriver,
      now: new Date(),
    });
    nextTotal = pricing.total;
    pricingUpdate = {
      baseAmount: pricing.baseAmount,
      lengthDiscount: pricing.lengthDiscount,
      promoDiscount: pricing.promoDiscount,
      appliedDiscountKind: pricing.appliedDiscountKind,
      appliedDiscountLabel: pricing.appliedDiscountLabel,
      appliedDiscountAmount: pricing.appliedDiscountAmount,
      extrasAmount: pricing.extrasAmount,
      insuranceAmount: pricing.insuranceAmount,
      oneWayFee: pricing.oneWayFee,
      outOfHoursFee: pricing.outOfHoursFee,
      gstAmount: pricing.gstAmount,
      totalAmount: pricing.total,
    };
  }

  const oldPickup = booking.pickupDate;
  const oldReturn = booking.returnDate;
  const oldVehicleId = booking.vehicleId;

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      vehicleId: targetVehicle.id,
      categoryId: targetVehicle.categoryId,
      pickupLocationId: pickupLoc.id,
      returnLocationId: returnLoc.id,
      pickupDate: newPickup,
      pickupTime: input.pickupTime,
      returnDate: newReturn,
      returnTime: input.returnTime,
      ...(input.notesInternal !== undefined
        ? { notesInternal: input.notesInternal.trim() || null }
        : {}),
      ...pricingUpdate,
    },
  });

  if (
    oldPickup.getTime() !== newPickup.getTime() ||
    oldReturn.getTime() !== newReturn.getTime()
  ) {
    try {
      const { sendBookingRescheduledEmail } = await import(
        "@/lib/email/send-booking-rescheduled"
      );
      const full = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: { vehicle: true },
      });
      if (full) {
        await sendBookingRescheduledEmail({
          booking: full,
          vehicle: full.vehicle,
          oldPickup,
          oldReturn,
          reason: input.reason || "Reservation schedule updated by Rentzi staff",
        });
      }
    } catch (e) {
      console.error("[reservations] reschedule email failed:", e);
    }
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "reservation.update",
    entity: "Booking",
    entityId: booking.id,
    before: {
      vehicleId: oldVehicleId,
      pickupDate: oldPickup.toISOString(),
      returnDate: oldReturn.toISOString(),
      totalAmount: booking.totalAmount,
    },
    after: {
      vehicleId: targetVehicle.id,
      pickupDate: newPickup.toISOString(),
      returnDate: newReturn.toISOString(),
      totalAmount: nextTotal,
    },
  });

  revalidatePath("/admin/reservations");
  revalidatePath("/admin/calendar");
  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/pickups");
  revalidatePath("/admin");

  return { ok: true, totalAmount: nextTotal };
}

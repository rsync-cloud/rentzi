"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { getBookingBufferMinutes } from "@/lib/settings";
import { findBookingConflict } from "@/lib/booking-conflicts";

export async function rescheduleBooking(args: {
  bookingId: string;
  newPickupDateIso: string;
  newReturnDateIso: string;
  newPickupTime: string;
  newReturnTime: string;
  reason?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({
    where: { id: args.bookingId },
    include: { vehicle: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status === "Cancelled" || booking.status === "Closed" || booking.status === "Hired" || booking.status === "Returned") {
    return { ok: false, error: `Cannot reschedule a ${booking.status} booking.` };
  }
  if (!booking.vehicleId) {
    return { ok: false, error: "Cannot reschedule an unallocated booking. Allocate a vehicle first." };
  }

  const newPickup = nzDateTimeToUtc(args.newPickupDateIso, args.newPickupTime);
  const newReturn = nzDateTimeToUtc(args.newReturnDateIso, args.newReturnTime);

  if (newReturn <= newPickup) {
    return { ok: false, error: "Return must be after pickup." };
  }
  if (newPickup < new Date()) {
    return { ok: false, error: "Pickup cannot be in the past." };
  }

  // Buffer-aware conflict check via the shared helper. This correctly:
  // - Excludes Drafts (they never block)
  // - Excludes expired Reserved
  // - Respects strictReservationMode (active Reserved blocks only when ON)
  // - Applies the configured buffer from settings
  const conflict = await findBookingConflict({
    vehicleId: booking.vehicleId,
    pickupAt: newPickup,
    returnAt: newReturn,
    excludeBookingId: booking.id,
  });
  if (conflict && !conflict.isExpiredDraft) {
    return {
      ok: false,
      error: `Conflict with booking ${conflict.reference} on those dates (includes ${await getBookingBufferMinutes()}min buffer).`,
    };
  }

  // Vehicle maintenance blocks still apply (these are always hard conflicts)
  const bufferMs = (await getBookingBufferMinutes()) * 60_000;
  const expandedPickup = new Date(newPickup.getTime() - bufferMs);
  const expandedReturn = new Date(newReturn.getTime() + bufferMs);

  const blockConflict = await prisma.vehicleBlock.findFirst({
    where: {
      vehicleId: booking.vehicleId,
      AND: [
        { startDate: { lt: expandedReturn } },
        { endDate: { gt: expandedPickup } },
      ],
    },
    select: { reason: true },
  });
  if (blockConflict) {
    return { ok: false, error: `Vehicle is blocked: ${blockConflict.reason}.` };
  }

  const oldPickup = booking.pickupDate;
  const oldReturn = booking.returnDate;

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      pickupDate: newPickup,
      pickupTime: args.newPickupTime,
      returnDate: newReturn,
      returnTime: args.newReturnTime,
    },
  });

  // Notify customer
  try {
    const { sendBookingRescheduledEmail } = await import("@/lib/email/send-booking-rescheduled");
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
        reason: args.reason || "Rescheduled by FernDrive staff",
      });
    }
  } catch (e) {
    console.error("[reschedule] email failed:", e);
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.reschedule",
    entity: "Booking",
    entityId: booking.id,
    before: { pickupDate: oldPickup, returnDate: oldReturn },
    after: { pickupDate: newPickup, returnDate: newReturn },
  });

  revalidatePath("/admin/calendar");
  revalidatePath(`/admin/bookings/${booking.id}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin");
  return { ok: true };
}

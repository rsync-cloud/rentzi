"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite, requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { getStripe } from "@/lib/stripe";

async function loadBooking(id: string) {
  return prisma.booking.findUnique({
    where: { id },
    include: { vehicle: true },
  });
}

export async function markBookingHired(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await loadBooking(bookingId);
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Confirmed") {
    return { ok: false, error: `Booking is ${booking.status}, not Confirmed.` };
  }

  await prisma.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: bookingId },
      data: { status: "Hired" },
    });
    if (booking.vehicleId) {
      await tx.vehicle.update({
        where: { id: booking.vehicleId },
        data: { status: "On hire" },
      });
    }
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.mark_hired",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status },
    after: { status: "Hired" },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin");
  return { ok: true };
}

export async function markBookingReturned(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await loadBooking(bookingId);
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Hired") {
    return { ok: false, error: `Booking is ${booking.status}, not Hired.` };
  }

  await prisma.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: bookingId },
      data: { status: "Returned" },
    });
    if (booking.vehicleId) {
      await tx.vehicle.update({
        where: { id: booking.vehicleId },
        data: { status: "Available" },
      });
    }
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.mark_returned",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status },
    after: { status: "Returned" },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin");
  return { ok: true };
}

export async function markBookingClosed(bookingId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await loadBooking(bookingId);
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Returned") {
    return { ok: false, error: `Booking is ${booking.status}, not Returned.` };
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "Closed", closedAt: new Date() },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.mark_closed",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status },
    after: { status: "Closed" },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  return { ok: true };
}

export async function cancelBookingAdmin(
  bookingId: string,
  reason: string,
  refundFull: boolean,
): Promise<{ ok: true; refundAmount: number } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin required to cancel with refund." };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vehicle: true, payments: true, refunds: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status === "Cancelled") return { ok: false, error: "Already cancelled." };
  if (booking.status === "Closed") return { ok: false, error: "Cannot cancel a closed booking." };

  const alreadyRefunded = booking.refunds.reduce((sum, r) => sum + r.amount, 0);
  const refundable = booking.paidAmount - alreadyRefunded;
  const refundAmount = refundFull ? refundable : 0;

  let stripeRefundId: string | null = null;
  if (refundAmount > 0 && booking.paymentIntentId) {
    try {
      const stripe = getStripe();
      const refund = await stripe.refunds.create({
        payment_intent: booking.paymentIntentId,
        amount: refundAmount,
        reason: "requested_by_customer",
        metadata: { bookingId, cancelledBy: "admin" },
      });
      stripeRefundId = refund.id;
    } catch (e) {
      return { ok: false, error: `Stripe refund failed: ${e instanceof Error ? e.message : "Unknown"}.` };
    }
  }

  const paidPayment = booking.payments.find((p) => p.status === "succeeded" && p.amount > 0);

  await prisma.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "Cancelled",
        cancelledAt: new Date(),
        cancellationReason: reason || "Cancelled by staff",
      },
    });
    if (refundAmount > 0 && paidPayment) {
      await tx.refund.create({
        data: {
          bookingId,
          paymentId: paidPayment.id,
          amount: refundAmount,
          reason: reason || "Cancelled by staff",
          stripeRefundId,
        },
      });
    }
    if (booking.status === "Hired" && booking.vehicleId) {
      await tx.vehicle.update({
        where: { id: booking.vehicleId },
        data: { status: "Available" },
      });
    }
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.cancel_admin",
    entity: "Booking",
    entityId: bookingId,
    before: { status: booking.status, paidAmount: booking.paidAmount },
    after: { status: "Cancelled", refundAmount },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath("/admin/bookings");
  revalidatePath("/admin");
  return { ok: true, refundAmount };
}

export async function refundBooking(
  bookingId: string,
  amountCents: number,
  reason: string,
): Promise<{ ok: true; refundAmount: number } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin required to issue refunds." };

  if (amountCents <= 0) return { ok: false, error: "Amount must be positive." };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payments: true, refunds: true },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (!booking.paymentIntentId) return { ok: false, error: "No payment on file." };

  const alreadyRefunded = booking.refunds.reduce((sum, r) => sum + r.amount, 0);
  const refundable = booking.paidAmount - alreadyRefunded;
  if (amountCents > refundable) {
    return {
      ok: false,
      error: `Max refund is ${(refundable / 100).toFixed(2)} NZD (${(alreadyRefunded / 100).toFixed(2)} already refunded).`,
    };
  }

  let stripeRefundId: string | null = null;
  try {
    const stripe = getStripe();
    const refund = await stripe.refunds.create({
      payment_intent: booking.paymentIntentId,
      amount: amountCents,
      reason: "requested_by_customer",
      metadata: { bookingId },
    });
    stripeRefundId = refund.id;
  } catch (e) {
    return { ok: false, error: `Stripe refund failed: ${e instanceof Error ? e.message : "Unknown"}.` };
  }

  const paidPayment = booking.payments.find((p) => p.status === "succeeded" && p.amount > 0);
  if (!paidPayment) return { ok: false, error: "No successful payment found on booking." };

  await prisma.refund.create({
    data: {
      bookingId,
      paymentId: paidPayment.id,
      amount: amountCents,
      reason: reason || "Partial refund",
      stripeRefundId,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.refund",
    entity: "Booking",
    entityId: bookingId,
    after: { refundAmount: amountCents, reason, stripeRefundId },
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true, refundAmount: amountCents };
}

export async function updateBookingNotes(
  bookingId: string,
  notes: { internal?: string; customer?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Booking not found." };

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      ...(notes.internal !== undefined ? { notesInternal: notes.internal || null } : {}),
      ...(notes.customer !== undefined ? { notesCustomer: notes.customer || null } : {}),
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "booking.update_notes",
    entity: "Booking",
    entityId: bookingId,
    before: { notesInternal: booking.notesInternal, notesCustomer: booking.notesCustomer },
    after: notes,
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true };
}

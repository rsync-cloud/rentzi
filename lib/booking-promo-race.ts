import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { notifyStaff } from "@/lib/notifications";

export type LockedPromo = {
  id: string;
  totalLimit: number | null;
  perCustomerLimit: number | null;
};

export type PromoConflict = {
  kind: "total_limit" | "per_customer_limit" | "missing";
  message: string;
};

/**
 * Lock the promo code row inside the current transaction, so any concurrent
 * finalize / webhook path blocks until we commit or roll back. Prevents two
 * simultaneous bookings from both consuming the last redemption.
 */
export async function lockPromoCode(
  tx: Prisma.TransactionClient,
  promoCodeId: string,
): Promise<LockedPromo | null> {
  const rows = await tx.$queryRaw<LockedPromo[]>`
    SELECT id, "totalLimit", "perCustomerLimit"
    FROM "PromoCode"
    WHERE id = ${promoCodeId}
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

/**
 * Same as lockPromoCode but resolves by the code string. Used by
 * finalizeBooking / webhook since the Booking.promoCodeId FK is not
 * always persisted - the promo flow only writes the string into
 * Booking.promoCode.
 */
export async function lockPromoCodeByCode(
  tx: Prisma.TransactionClient,
  code: string,
): Promise<LockedPromo | null> {
  const rows = await tx.$queryRaw<LockedPromo[]>`
    SELECT id, "totalLimit", "perCustomerLimit"
    FROM "PromoCode"
    WHERE code = ${code.toUpperCase()}
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

/**
 * Check limits against a locked promo. Must be called inside the same
 * transaction that performed lockPromoCode.
 */
export async function checkPromoLimit(
  tx: Prisma.TransactionClient,
  promo: LockedPromo,
  customerId: string | null,
): Promise<PromoConflict | null> {
  const totalCount = await tx.promoRedemption.count({
    where: { promoCodeId: promo.id },
  });
  if (promo.totalLimit && totalCount >= promo.totalLimit) {
    return {
      kind: "total_limit",
      message: "This promo code has just been fully used.",
    };
  }

  if (promo.perCustomerLimit && customerId) {
    const mine = await tx.promoRedemption.count({
      where: { promoCodeId: promo.id, customerId },
    });
    if (mine >= promo.perCustomerLimit) {
      return {
        kind: "per_customer_limit",
        message: "You've already used this promo code the maximum number of times.",
      };
    }
  }

  return null;
}

/**
 * Refund + cancel after losing a promo race. Creates Payment (status="refunded")
 * and Refund rows for accounting, cancels the booking, notifies admin, and
 * emails the customer.
 */
export async function handlePromoRaceRefund(opts: {
  bookingId: string;
  reference: string;
  piId: string;
  piAmount: number;
  piCurrency: string;
  paymentMethod: string;
  reason: string;
}): Promise<void> {
  const stripe = getStripe();

  let stripeRefundId: string | null = null;
  try {
    const refund = await stripe.refunds.create({
      payment_intent: opts.piId,
      metadata: {
        bookingId: opts.bookingId,
        reason: "promo_race_lost",
      },
    });
    stripeRefundId = refund.id;
  } catch (e) {
    console.error("[promo-race] Stripe refund failed:", e);
  }

  try {
    const payment = await prisma.payment.create({
      data: {
        bookingId: opts.bookingId,
        stripeIntentId: opts.piId,
        amount: opts.piAmount,
        currency: opts.piCurrency,
        status: "refunded",
        method: opts.paymentMethod,
      },
    });

    await prisma.refund.create({
      data: {
        bookingId: opts.bookingId,
        paymentId: payment.id,
        amount: opts.piAmount,
        reason: `${opts.reason} (auto-refunded)`,
        stripeRefundId,
      },
    });
  } catch (e) {
    console.error("[promo-race] Payment/Refund record failed:", e);
  }

  await prisma.booking.update({
    where: { id: opts.bookingId },
    data: {
      status: "Cancelled",
      cancelledAt: new Date(),
      cancellationReason: `${opts.reason} Full refund issued.`,
    },
  });

  try {
    await notifyStaff({
      type: "refund_issued",
      title: `Promo race refund: ${opts.reference}`,
      body: `${opts.reason} Payment refunded in full. Customer will need to rebook without the promo.`,
      link: `/admin/bookings/${opts.bookingId}`,
      email: true,
    });
  } catch (e) {
    console.error("[promo-race] notifyStaff failed:", e);
  }

  try {
    const full = await prisma.booking.findUnique({
      where: { id: opts.bookingId },
      include: {
        vehicle: { include: { category: true, location: true } },
        pickupLocation: true,
        returnLocation: true,
      },
    });
    if (full?.vehicle) {
      const { sendCancellationEmail } = await import("@/lib/email/send-cancellation");
      await sendCancellationEmail({
        booking: full,
        vehicle: full.vehicle,
        pickupLocation: full.pickupLocation,
        returnLocation: full.returnLocation,
        refundAmount: opts.piAmount,
        refundPercent: 100,
        refundStatus: "auto_processed",
      });
    }
  } catch (e) {
    console.error("[promo-race] customer email failed:", e);
  }
}

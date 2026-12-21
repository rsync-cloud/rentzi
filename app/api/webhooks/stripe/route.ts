export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { headers } from "next/headers";
import { getStripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { sendBookingConfirmationEmail } from "@/lib/email/send-booking-confirmation";
import { ensurePromoRedemption } from "@/lib/promo-redemption";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const signature = (await headers()).get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) {
    console.error("[stripe-webhook] Missing header or secret:", {
      hasSignature: !!signature,
      hasSecret: !!secret,
      secretPrefix: secret ? secret.slice(0, 10) + "..." : null,
    });
    return NextResponse.json({ error: "Missing signature or secret" }, { status: 400 });
  }

  const body = await request.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    console.error("[stripe-webhook] Signature verification failed:", {
      message: (err as Error).message,
      secretPrefix: secret.slice(0, 12) + "...",
      signaturePrefix: signature.slice(0, 16) + "...",
      bodyLength: body.length,
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const existing = await prisma.stripeEvent.findUnique({
    where: { stripeId: event.id },
  });
  if (existing) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  try {
    await handleEvent(event);
    await prisma.stripeEvent.create({
      data: {
        stripeId: event.id,
        type: event.type,
        payloadJson: event as any,
      },
    }).catch((e: any) => {
      if (e?.code !== "P2002") throw e;
    });
  } catch (err) {
    console.error("[stripe-webhook] Handler failed:", {
      id: event.id,
      type: event.type,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

async function handleEvent(event: Stripe.Event) {
  switch (event.type) {
    case "payment_intent.succeeded":
      await handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
      break;
    case "payment_intent.payment_failed":
      await handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
      break;
    case "payment_intent.canceled":
      await handlePaymentCanceled(event.data.object as Stripe.PaymentIntent);
      break;
    case "charge.refunded":
      await handleChargeRefunded(event.data.object as Stripe.Charge);
      break;
    default:
      break;
  }
}

async function handlePaymentSucceeded(pi: Stripe.PaymentIntent) {
  const bookingId = pi.metadata?.bookingId;
  if (!bookingId) {
    console.warn("[stripe-webhook] PI has no bookingId metadata:", pi.id);
    return;
  }

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) {
    console.warn("[stripe-webhook] Booking not found for PI:", pi.id, bookingId);
    return;
  }

  if (booking.status === "Confirmed") {
    // Booking was already confirmed (usually finalizeBooking won the race).
    // Still ensure the promo redemption exists - idempotent.
    await ensurePromoRedemption(booking);
    return;
  }

  if (booking.status === "Cancelled") {
    // Already cancelled - likely by a promo race loser, or admin action.
    // Don't re-confirm; the refund path already ran.
    return;
  }

  const now = new Date();
  const isFullPayment = pi.amount === booking.totalAmount;
  const isDeposit = pi.amount > 0 && pi.amount < booking.totalAmount;
  const paymentMode = pi.metadata?.paymentMode ?? (isFullPayment ? "full" : "deposit");

  if (!isFullPayment && !isDeposit) {
    console.warn("[stripe-webhook] PI amount doesn't match booking total:", {
      bookingId, reference: booking.reference,
      piAmount: pi.amount, bookingTotal: booking.totalAmount, mode: paymentMode,
    });
    return;
  }

  type TxResult =
    | { conflict: false }
    | { conflict: true; message: string };

  let txResult: TxResult = { conflict: false };
  if (booking.promoCode && booking.appliedDiscountKind === "Promo") {
    const { lockPromoCodeByCode, checkPromoLimit } = await import("@/lib/booking-promo-race");
    const lockedPromo = await lockPromoCodeByCode(prisma, booking.promoCode);
    if (lockedPromo) {
      const promoConflict = await checkPromoLimit(prisma, lockedPromo, booking.customerId);
      if (promoConflict) {
        txResult = { conflict: true, message: promoConflict.message };
      }
    }
  }

  if (!txResult.conflict) {
    try {
      await prisma.$transaction([
        prisma.payment.create({
          data: {
            bookingId,
            stripeIntentId: pi.id,
            amount: pi.amount,
            currency: pi.currency,
            status: "succeeded",
            method: pi.payment_method_types?.[0] ?? "card",
          },
        }),
        prisma.booking.update({
          where: { id: bookingId },
          data: {
            status: "Confirmed",
            paidAmount: pi.amount,
            paymentStatus: isFullPayment ? "paid_full" : "deposit_paid",
            depositPaidAmount: isFullPayment ? 0 : pi.amount,
            expiresAt: null,
            accessTokenExpiresAt: null,
            paymentIntentId: pi.id,
            acceptedTermsAt: booking.acceptedTermsAt ?? now,
            acceptedCancellationAt: booking.acceptedCancellationAt ?? now,
          },
        }),
      ]);
    } catch (err) {
      const code = err && typeof err === "object" && "code" in err ? err.code : undefined;
      const msg = err instanceof Error ? err.message : String(err);
      if (code !== "P2002" && !/UNIQUE constraint failed/i.test(msg)) {
        throw err;
      }
      await prisma.booking.updateMany({
        where: { id: bookingId, status: { not: "Cancelled" } },
        data: {
          status: "Confirmed",
          paidAmount: pi.amount,
          paymentStatus: isFullPayment ? "paid_full" : "deposit_paid",
          depositPaidAmount: isFullPayment ? 0 : pi.amount,
          expiresAt: null,
          accessTokenExpiresAt: null,
          paymentIntentId: pi.id,
          acceptedTermsAt: booking.acceptedTermsAt ?? now,
          acceptedCancellationAt: booking.acceptedCancellationAt ?? now,
        },
      });
    }
  }

  if (txResult.conflict) {
    const { handlePromoRaceRefund } = await import("@/lib/booking-promo-race");
    await handlePromoRaceRefund({
      bookingId,
      reference: booking.reference,
      piId: pi.id,
      piAmount: pi.amount,
      piCurrency: pi.currency,
      paymentMethod: pi.payment_method_types?.[0] ?? "card",
      reason: txResult.message,
    });
    return;
  }

  // Record promo usage. Idempotent. Uses pre-transaction snapshot which is
  // fine because promoCode/appliedDiscount* don't change during payment.
  await ensurePromoRedemption(booking);

  const staff = await prisma.profile.findMany({
    where: { role: { in: ["super_admin", "manager", "staff"] } },
    select: { id: true },
  });
  if (staff.length > 0) {
    const link = `/admin/bookings/${bookingId}`;
    const existingNotifications = await prisma.notification.count({ where: { link } });
    if (existingNotifications === 0) {
      await prisma.notification.createMany({
        data: staff.map((s) => ({
          userId: s.id,
          type: "booking_confirmed",
          title: `New booking ${booking.reference}`,
          body: `${booking.guestName ?? "Guest"} - $${(pi.amount / 100).toFixed(2)} NZD`,
          link,
        })),
      });
    }
  }

  try {
    const full = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: { include: { category: true, location: true } },
        category: true,
        pickupLocation: true,
        returnLocation: true,
      },
    });
    if (full) {
      await sendBookingConfirmationEmail({
        booking: full,
        vehicle: full.vehicle,
        category: full.category,
        pickupLocation: full.pickupLocation,
        returnLocation: full.returnLocation,
      });
    }
  } catch (e) {
    console.error("[stripe-webhook] Confirmation email failed:", e);
  }
}

async function handlePaymentFailed(pi: Stripe.PaymentIntent) {
  console.warn("[stripe-webhook] Payment failed:", {
    id: pi.id,
    bookingId: pi.metadata?.bookingId,
    reason: pi.last_payment_error?.message,
  });
}

async function handlePaymentCanceled(pi: Stripe.PaymentIntent) {
  console.warn("[stripe-webhook] Payment canceled:", {
    id: pi.id,
    bookingId: pi.metadata?.bookingId,
  });
}

async function handleChargeRefunded(charge: Stripe.Charge) {
  const piId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent?.id;
  if (!piId) return;

  const payment = await prisma.payment.findFirst({ where: { stripeIntentId: piId } });
  if (!payment) {
    console.warn("[stripe-webhook] Refund for unknown payment:", piId);
    return;
  }

  const refundAmount = charge.amount_refunded;
  const existingRefunds = await prisma.refund.aggregate({
    where: { paymentId: payment.id },
    _sum: { amount: true },
  });
  const alreadyRefunded = existingRefunds._sum.amount ?? 0;
  const delta = refundAmount - alreadyRefunded;
  if (delta <= 0) return;

  const existingChargeRefund = await prisma.refund.findFirst({
    where: { paymentId: payment.id, stripeRefundId: charge.id, amount: delta },
  });
  if (existingChargeRefund) return;

  await prisma.refund.create({
    data: {
      bookingId: payment.bookingId,
      paymentId: payment.id,
      amount: delta,
      reason: "Stripe refund",
      stripeRefundId: charge.id,
    },
  });
}

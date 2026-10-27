import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { headers } from "next/headers";
import { getStripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { sendBookingConfirmationEmail } from "@/lib/email/send-booking-confirmation";

// Force Node runtime — Stripe Node SDK requires it
export const runtime = "nodejs";

/**
 * Stripe webhook handler.
 *
 * Security guarantees:
 *  1. Signature is verified against STRIPE_WEBHOOK_SECRET (tamper-proof).
 *  2. Every event ID is recorded in StripeEvent — replays are no-ops.
 *  3. Booking state changes go through a single transaction.
 *  4. Email is sent AFTER the DB commit — a Resend failure never fails
 *     the webhook (Stripe retries are not desired for email errors).
 *
 * Handles:
 *  - payment_intent.succeeded:      confirm booking, create Payment row, email
 *  - payment_intent.payment_failed: log; booking stays Reserved (user retries)
 *  - payment_intent.canceled:       log; booking stays Reserved
 *  - charge.refunded:               create Refund row if not already present
 */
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

  // Raw body required for signature verification — do NOT parse as JSON first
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

  // Idempotency — skip if we've seen this event before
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
    });
  } catch (err) {
    console.error("[stripe-webhook] Handler failed:", {
      id: event.id,
      type: event.type,
      error: err instanceof Error ? err.message : String(err),
    });
    // Return 500 so Stripe retries. The event is NOT recorded, so a
    // retry will re-attempt. Ensure handlers are idempotent.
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
      // Ignore other event types — we only care about payments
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
    // Already handled — safe no-op
    return;
  }

  const now = new Date();

  // Confirm atomically. Consent timestamps set here as fallback —
  // browser's /confirmation poll also sets them, whichever wins is fine.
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
        expiresAt: null,
        paymentIntentId: pi.id,
        acceptedTermsAt: booking.acceptedTermsAt ?? now,
        acceptedCancellationAt: booking.acceptedCancellationAt ?? now,
      },
    }),
  ]);

  // In-app notifications for admin staff — idempotent via existing check
  const staff = await prisma.profile.findMany({
    where: { role: { in: ["super_admin", "manager", "staff"] } },
    select: { id: true },
  });
  if (staff.length > 0) {
    const link = `/admin/bookings/${bookingId}`;
    const existing = await prisma.notification.count({ where: { link } });
    if (existing === 0) {
      await prisma.notification.createMany({
        data: staff.map((s) => ({
          userId: s.id,
          type: "booking_confirmed",
          title: `New booking ${booking.reference}`,
          body: `${booking.guestName ?? "Guest"} — $${(pi.amount / 100).toFixed(2)} NZD`,
          link,
        })),
      });
    }
  }

  // Confirmation email
  try {
    const full = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: { include: { category: true, location: true } },
        pickupLocation: true,
        returnLocation: true,
      },
    });
    if (full?.vehicle) {
      await sendBookingConfirmationEmail({
        booking: full,
        vehicle: full.vehicle,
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
  // Booking stays Reserved — user can retry from payment page
}

async function handlePaymentCanceled(pi: Stripe.PaymentIntent) {
  console.warn("[stripe-webhook] Payment canceled:", {
    id: pi.id,
    bookingId: pi.metadata?.bookingId,
  });
  // Booking stays Reserved
}

async function handleChargeRefunded(charge: Stripe.Charge) {
  const piId = typeof charge.payment_intent === "string"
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

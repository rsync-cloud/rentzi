import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendReviewRequestEmail } from "@/lib/email/send-review-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ASCII-only strings below (no smart quotes, no unicode).
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const HOURS_AFTER_RETURN = 24;

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - HOURS_AFTER_RETURN * 3_600_000);

  const candidates = await prisma.booking.findMany({
    where: {
      status: { in: ["Returned", "Closed"] },
      returnDate: { lte: cutoff },
      reviewRequestSentAt: null,
      guestEmail: { not: null },
      customerId: { not: null },
    },
    include: { vehicle: true },
    take: 50,
  });

  const bookingIds = candidates.map((b) => b.id);
  const existingReviews = await prisma.review.findMany({
    where: { bookingId: { in: bookingIds } },
    select: { bookingId: true },
  });
  const reviewedBookingIds = new Set(
    existingReviews.map((r) => r.bookingId).filter(Boolean),
  );

  let sent = 0;
  for (const booking of candidates) {
    if (reviewedBookingIds.has(booking.id)) continue;

    let reviewToken = booking.reviewToken;
    if (!reviewToken) {
      reviewToken = randomBytes(24).toString("base64url");
      await prisma.booking.update({
        where: { id: booking.id },
        data: { reviewToken },
      });
    }

    try {
      await sendReviewRequestEmail({
        booking,
        vehicle: booking.vehicle,
        reviewUrl: `${APP_URL}/review/${reviewToken}`,
      });
      await prisma.booking.update({
        where: { id: booking.id },
        data: { reviewRequestSentAt: now },
      });
      sent++;
    } catch (e) {
      console.error("[review-request] failed for", booking.reference, e);
    }
  }

  return NextResponse.json({
    ok: true,
    sent,
    candidates: candidates.length,
  });
}

// QStash sends POST by default. Accept both GET and POST so the
// endpoint works whether triggered by QStash, Vercel cron (GET), or curl.
export const POST = GET;

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendAbandonedReminderEmail } from "@/lib/email/send-abandoned-reminder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const hour1Ago = new Date(now - 60 * 60 * 1000);
  const hour1Ago2 = new Date(now - 65 * 60 * 1000);
  const hours23Ago = new Date(now - 23 * 60 * 60 * 1000);
  const hours24Ago = new Date(now - 24 * 60 * 60 * 1000);

  // First reminder: created 55-65 min ago
  const firstReminderDue = await prisma.booking.findMany({
    where: {
      status: "Draft",
      guestEmail: { not: null },
      accessToken: { not: null },
      abandonedEmail1SentAt: null,
      createdAt: { gte: hour1Ago2, lte: hour1Ago },
    },
    include: { vehicle: true },
    take: 50,
  });

  let firstSent = 0;
  for (const b of firstReminderDue) {
    if (!b.vehicle || !b.accessToken) continue;
    try {
      await sendAbandonedReminderEmail({
        booking: b,
        vehicle: b.vehicle,
        resumeUrl: `${APP_URL}/booking/resume/${b.accessToken}`,
        isFinal: false,
      });
      await prisma.booking.update({
        where: { id: b.id },
        data: { abandonedEmail1SentAt: new Date() },
      });
      firstSent++;
    } catch (e) {
      console.error("[abandoned] 1h email failed:", b.reference, e);
    }
  }

  // Second reminder: created 23-24h ago
  const secondReminderDue = await prisma.booking.findMany({
    where: {
      status: "Reserved",
      guestEmail: { not: null },
      accessToken: { not: null },
      abandonedEmail2SentAt: null,
      createdAt: { gte: hours24Ago, lte: hours23Ago },
    },
    include: { vehicle: true },
    take: 50,
  });

  let secondSent = 0;
  for (const b of secondReminderDue) {
    if (!b.vehicle || !b.accessToken) continue;
    try {
      await sendAbandonedReminderEmail({
        booking: b,
        vehicle: b.vehicle,
        resumeUrl: `${APP_URL}/booking/resume/${b.accessToken}`,
        isFinal: true,
      });
      await prisma.booking.update({
        where: { id: b.id },
        data: { abandonedEmail2SentAt: new Date() },
      });
      secondSent++;
    } catch (e) {
      console.error("[abandoned] 24h email failed:", b.reference, e);
    }
  }

  return NextResponse.json({
    ok: true,
    firstSent,
    secondSent,
    firstCandidates: firstReminderDue.length,
    secondCandidates: secondReminderDue.length,
  });
}

// QStash sends POST by default. Accept both GET and POST so the
// endpoint works whether triggered by QStash, Vercel cron (GET), or curl.
export const POST = GET;

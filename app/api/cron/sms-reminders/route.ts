import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendSms, renderSmsTemplate, toE164Nz } from "@/lib/sms";
import { getSmsSettings, getBusinessInfoCached } from "@/lib/settings";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BATCH_LIMIT = 50;

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [settings, business] = await Promise.all([
    getSmsSettings(),
    getBusinessInfoCached(),
  ]);

  const now = new Date();
  const results = {
    pickupSent: 0,
    pickupFailed: 0,
    returnSent: 0,
    returnFailed: 0,
    pickupCandidates: 0,
    returnCandidates: 0,
  };

  // --- Pickup reminders ---
  if (settings.pickupEnabled) {
    const pickupWindowEnd = new Date(now.getTime() + settings.pickupHoursBefore * 3_600_000);
    const candidates = await prisma.booking.findMany({
      where: {
        status: "Confirmed",
        pickupReminderSentAt: null,
        pickupDate: { gt: now, lte: pickupWindowEnd },
        smsOptIn: true,
        customer: {
          is: {
            phone: { not: "" },
          },
        },
      },
      include: {
        customer: { select: { firstName: true, phone: true } },
        vehicle: true,
        pickupLocation: true,
        returnLocation: true,
      },
      take: BATCH_LIMIT,
      orderBy: { pickupDate: "asc" },
    });
    results.pickupCandidates = candidates.length;

    for (const b of candidates) {
      if (!b.customer?.phone) continue;
      const phone = toE164Nz(b.customer.phone);
      if (!phone || !phone.startsWith("+64")) {
        console.warn("[sms] non-NZ or invalid phone, skipping:", b.customer.phone, "ref:", b.reference);
        results.pickupFailed++;
        continue;
      }

      const body = renderSmsTemplate(settings.pickupTemplate, {
        name: b.customer.firstName ?? "",
        reference: b.reference,
        vehicle: b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "vehicle",
        pickupDate: fmtNZ(b.pickupDate),
        pickupTime: fmtNZTime(b.pickupDate),
        pickupLocation: b.pickupLocation.name,
        returnDate: fmtNZ(b.returnDate),
        returnTime: fmtNZTime(b.returnDate),
        returnLocation: b.returnLocation.name,
        phone: business.phone ?? "",
      });

      const sent = await sendSms(phone, body);
      if (sent.ok) {
        await prisma.booking.update({
          where: { id: b.id },
          data: { pickupReminderSentAt: now },
        });
        results.pickupSent++;
      } else {
        console.error("[sms] pickup send failed:", b.reference, sent.error);
        results.pickupFailed++;
      }
    }
  }

  // --- Return reminders ---
  if (settings.returnEnabled) {
    const returnWindowEnd = new Date(now.getTime() + settings.returnHoursBefore * 3_600_000);
    const candidates = await prisma.booking.findMany({
      where: {
        status: { in: ["Confirmed", "Hired"] },
        returnReminderSentAt: null,
        returnDate: { gt: now, lte: returnWindowEnd },
        smsOptIn: true,
        customer: {
          is: {
            phone: { not: "" },
          },
        },
      },
      include: {
        customer: { select: { firstName: true, phone: true } },
        vehicle: true,
        pickupLocation: true,
        returnLocation: true,
      },
      take: BATCH_LIMIT,
      orderBy: { returnDate: "asc" },
    });
    results.returnCandidates = candidates.length;

    for (const b of candidates) {
      if (!b.customer?.phone) continue;
      const phone = toE164Nz(b.customer.phone);
      if (!phone || !phone.startsWith("+64")) {
        console.warn("[sms] non-NZ or invalid phone, skipping:", b.customer.phone, "ref:", b.reference);
        results.returnFailed++;
        continue;
      }

      const body = renderSmsTemplate(settings.returnTemplate, {
        name: b.customer.firstName ?? "",
        reference: b.reference,
        vehicle: b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "vehicle",
        pickupDate: fmtNZ(b.pickupDate),
        pickupTime: fmtNZTime(b.pickupDate),
        pickupLocation: b.pickupLocation.name,
        returnDate: fmtNZ(b.returnDate),
        returnTime: fmtNZTime(b.returnDate),
        returnLocation: b.returnLocation.name,
        phone: business.phone ?? "",
      });

      const sent = await sendSms(phone, body);
      if (sent.ok) {
        await prisma.booking.update({
          where: { id: b.id },
          data: { returnReminderSentAt: now },
        });
        results.returnSent++;
      } else {
        console.error("[sms] return send failed:", b.reference, sent.error);
        results.returnFailed++;
      }
    }
  }

  return NextResponse.json({ ok: true, ...results });
}

// QStash sends POST by default. Accept both GET and POST so the
// endpoint works whether triggered by QStash, Vercel cron (GET), or curl.
export const POST = GET;

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getResend, FROM_EMAIL } from "@/lib/email/resend";
import { fmtNZ } from "@/lib/nz-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  // Find Reserved bookings past their payment due date
  const expired = await prisma.booking.findMany({
    where: {
      status: "Reserved",
      paymentStatus: "unpaid",
      paymentDueAt: { lte: now },
    },
    include: {
      vehicle: true,
      pickupLocation: true,
      returnLocation: true,
    },
    take: 50,
  });

  let cancelled = 0;
  for (const booking of expired) {
    try {
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: "Cancelled",
          cancelledAt: now,
          cancellationReason: "Reservation expired - no payment received",
        },
      });

      // Send expiry email to customer
      if (booking.guestEmail) {
        try {
          const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
          const rebookUrl = `${appUrl}/search`;
          const html = `
            <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
              <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
              <h1 style="font-family:Georgia,serif;font-size:24px;margin:0 0 16px">Your reservation has expired</h1>
              <p style="color:#7A756C;line-height:1.6">
                Hi ${booking.guestName ?? "there"} - the reservation for
                <strong>${booking.vehicle?.make ?? "the vehicle"} ${booking.vehicle?.model ?? ""}</strong>
                (${booking.reference}) expired without payment being received,
                so it's been released. If you'd still like to book, the vehicle
                may be available on fresh dates.
              </p>
              <p style="margin:24px 0">
                <a href="${rebookUrl}" style="display:inline-block;background:#B8542A;color:#fff;padding:12px 24px;border-radius:4px;text-decoration:none;font-weight:500">
                  Search again
                </a>
              </p>
              <p style="color:#7A756C;font-size:13px;line-height:1.6">
                Questions? Reply to this email or call ${booking.pickupLocation?.phone ?? "us"}.
              </p>
            </div>
          `;
          await getResend().emails.send({
            from: FROM_EMAIL,
            to: booking.guestEmail,
            subject: `Reservation expired - ${booking.reference}`,
            html,
          });
        } catch (e) {
          console.error("[expire-reservations] email failed for", booking.reference, e);
        }
      }

      cancelled++;
    } catch (e) {
      console.error("[expire-reservations] failed for", booking.reference, e);
    }
  }

  return NextResponse.json({ ok: true, cancelled, candidates: expired.length });
}

// QStash sends POST by default. Accept both GET and POST so the
// endpoint works whether triggered by QStash, Vercel cron (GET), or curl.
export const POST = GET;

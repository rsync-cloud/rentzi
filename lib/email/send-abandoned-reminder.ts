import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle } from "@prisma/client";
import { fmtNZ } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";

export async function sendAbandonedReminderEmail({
  booking,
  vehicle,
  resumeUrl,
  isFinal,
}: {
  booking: Booking;
  vehicle: Vehicle;
  resumeUrl: string;
  isFinal: boolean;
}) {
  const to = booking.guestEmail;
  if (!to) return;

  const subject = isFinal
    ? `Final reminder: your FernDrive booking ${booking.reference}`
    : `Did you forget to finish your FernDrive booking?`;

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">
        ${isFinal ? "Last chance to finish your booking" : "You didn't finish your booking"}
      </h1>
      <p style="color:#7A756C;line-height:1.6">
        Hi ${booking.guestName ?? "there"} - we noticed you started booking a
        <strong>${vehicle.make} ${vehicle.model}</strong> for
        <strong>${fmtNZ(booking.pickupDate)}</strong>
        but didn't complete payment.
      </p>
      <p style="color:#7A756C;line-height:1.6">
        Your draft total was <strong>${formatNZD(booking.totalAmount)} NZD</strong>
        (reference <strong style="font-family:ui-monospace,monospace">${booking.reference}</strong>).
      </p>
      <p style="margin:24px 0">
        <a href="${resumeUrl}" style="display:inline-block;background:#B8542A;color:#fff;padding:12px 24px;border-radius:4px;text-decoration:none;font-weight:500">
          Resume booking
        </a>
      </p>
      <p style="color:#7A756C;font-size:12px">
        This link expires in 24 hours. If it's already expired, you can
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}" style="color:#B8542A">start a new booking</a>.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({ from: FROM_EMAIL, to, subject, html });
    if (error) console.error("[email] Abandoned send failed:", error);
  } catch (e) {
    console.error("[email] Abandoned send failed:", e);
  }
}

import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle } from "@prisma/client";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";

export async function sendBookingRescheduledEmail({
  booking,
  vehicle,
  oldPickup,
  oldReturn,
  reason,
}: {
  booking: Booking;
  vehicle: Vehicle | null;
  oldPickup: Date;
  oldReturn: Date;
  reason?: string;
}) {
  const to = booking.guestEmail;
  if (!to) return;

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">Your booking dates have changed</h1>
      <p style="color:#7A756C;line-height:1.6">
        Hi ${booking.guestName ?? "there"} - your booking
        <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${booking.reference}</strong>
        ${vehicle ? `for the ${vehicle.make} ${vehicle.model}` : ""} has been rescheduled.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7;margin:16px 0">
        <tr>
          <td style="padding:12px;color:#7A756C;font-size:13px;border-bottom:1px solid #D6D2C7">Previous pickup</td>
          <td style="padding:12px;text-align:right;text-decoration:line-through;color:#7A756C">
            ${fmtNZ(oldPickup)} at ${fmtNZTime(oldPickup)}
          </td>
        </tr>
        <tr>
          <td style="padding:12px;color:#7A756C;font-size:13px;border-bottom:1px solid #D6D2C7">New pickup</td>
          <td style="padding:12px;text-align:right;font-weight:600;color:#1C1B18">
            ${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}
          </td>
        </tr>
        <tr>
          <td style="padding:12px;color:#7A756C;font-size:13px;border-bottom:1px solid #D6D2C7">Previous return</td>
          <td style="padding:12px;text-align:right;text-decoration:line-through;color:#7A756C">
            ${fmtNZ(oldReturn)} at ${fmtNZTime(oldReturn)}
          </td>
        </tr>
        <tr>
          <td style="padding:12px;color:#7A756C;font-size:13px">New return</td>
          <td style="padding:12px;text-align:right;font-weight:600;color:#1C1B18">
            ${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}
          </td>
        </tr>
        ${reason ? `<tr><td style="padding:12px;color:#7A756C;font-size:13px;border-top:1px solid #D6D2C7">Reason</td><td style="padding:12px;text-align:right">${reason}</td></tr>` : ""}
      </table>

      <p style="color:#7A756C;font-size:13px;line-height:1.6">
        If these dates don't work, reply to this email or call us on 09 555 0100 (Auckland) / 07 555 0200 (Hamilton)
        and we'll sort it out. The booking total (${formatNZD(booking.totalAmount)} NZD) may change if the duration
        changed - we'll be in touch if there's an adjustment.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Your FernDrive booking ${booking.reference} - dates updated`,
      html,
    });
    if (error) console.error("[email] Reschedule notification failed:", error);
  } catch (e) {
    console.error("[email] Reschedule notification failed:", e);
  }
}

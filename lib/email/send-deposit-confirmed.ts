import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle, Location } from "@prisma/client";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";

type Data = {
  booking: Booking;
  vehicle: Vehicle;
  pickupLocation: Location;
  returnLocation: Location;
};

export async function sendDepositConfirmedEmail({
  booking,
  vehicle,
  pickupLocation,
  returnLocation,
}: Data) {
  const to = booking.guestEmail;
  if (!to) return;

  const balance = booking.totalAmount - booking.depositPaidAmount;

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">Your booking is confirmed</h1>
      <p style="color:#7A756C;line-height:1.6;margin:0 0 16px">
        Hi ${booking.guestName ?? "there"} - we've received your deposit. Your
        <strong>${vehicle.make} ${vehicle.model}</strong> is booked. Reference:
        <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${booking.reference}</strong>.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7;margin:16px 0">
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Pickup</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right">${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}<br><span style="color:#7A756C;font-size:12px">${pickupLocation.name}</span></td></tr>
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Return</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right">${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}<br><span style="color:#7A756C;font-size:12px">${returnLocation.name}</span></td></tr>
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Total</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right;font-family:ui-monospace,monospace">${formatNZD(booking.totalAmount)}</td></tr>
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Deposit paid</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right;font-family:ui-monospace,monospace;color:#4A7C59">${formatNZD(booking.depositPaidAmount)}</td></tr>
        <tr><td style="padding:12px;color:#1C1B18;font-weight:600;font-size:13px">Balance due at pickup</td>
            <td style="padding:12px;text-align:right;font-family:ui-monospace,monospace;font-weight:600">${formatNZD(balance)}</td></tr>
      </table>

      <p style="color:#7A756C;font-size:13px;line-height:1.6">
        Please bring your driver licence and this reference to the pickup desk.
        The balance will be collected when you pick up the car.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Booking confirmed - ${booking.reference} (balance at pickup)`,
      html,
    });
    if (error) console.error("[email] deposit-confirmed send failed:", error);
  } catch (e) {
    console.error("[email] deposit-confirmed send failed:", e);
  }
}

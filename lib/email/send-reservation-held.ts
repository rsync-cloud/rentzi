import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle, VehicleCategory, Location } from "@prisma/client";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";
import { generateBookingPdfBuffer } from "@/lib/pdf/generate-booking-pdf";

type Data = {
  booking: Booking;
  vehicle?: Vehicle | null;
  category?: VehicleCategory | null;
  pickupLocation: Location;
  returnLocation: Location;
  expiresAtLabel: string;
};

export async function sendReservationHeldEmail({
  booking,
  vehicle,
  category,
  pickupLocation,
  returnLocation,
  expiresAtLabel,
}: Data) {
  const to = booking.guestEmail;
  if (!to) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const payUrl = `${appUrl}/booking/${booking.id}/payment`;
  const pdfUrl = booking.accessToken
    ? `${appUrl}/api/bookings/${booking.id}/pdf?token=${encodeURIComponent(booking.accessToken)}`
    : payUrl;

  const modelLabel = vehicle
    ? `${vehicle.make} ${vehicle.model}`
    : (category?.name ?? "your selected vehicle category");

  let attachments: { filename: string; content: Buffer }[] = [];
  try {
    const generated = await generateBookingPdfBuffer(booking.id);
    if (generated) {
      attachments = [
        {
          filename: `rentzi-reservation-${booking.reference}.pdf`,
          content: generated.buffer,
        },
      ];
    }
  } catch (e) {
    console.error("[email] Reservation PDF generation failed:", e);
  }

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">RENTZI</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">Your reservation is held</h1>
      <p style="color:#7A756C;line-height:1.6;margin:0 0 16px">
        Hi ${booking.guestName ?? "there"} - thanks for your interest in
        <strong>${modelLabel}</strong>. We've logged your
        reservation request and attached your reservation summary PDF. Reference:
        <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${booking.reference}</strong>.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7;margin:16px 0">
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Pickup</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right">${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}<br><span style="color:#7A756C;font-size:12px">${pickupLocation.name}</span></td></tr>
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Return</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right">${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}<br><span style="color:#7A756C;font-size:12px">${returnLocation.name}</span></td></tr>
        <tr><td style="padding:12px;color:#7A756C;font-size:13px">Estimated total</td>
            <td style="padding:12px;text-align:right;font-family:ui-monospace,monospace;font-weight:500">${formatNZD(booking.totalAmount)}</td></tr>
      </table>

      <p style="color:#7A756C;line-height:1.6;margin:0 0 16px">
        <strong>What happens next:</strong> we'll call you within 24 hours to
        confirm availability and take payment. If you'd like to lock in the
        booking right now, use the link below.
      </p>

      <p style="margin:24px 0">
        <a href="${payUrl}" style="display:inline-block;background:#B8542A;color:#fff;padding:12px 24px;border-radius:4px;text-decoration:none;font-weight:500;margin-right:10px">
          Pay now and confirm
        </a>
        <a href="${pdfUrl}" style="display:inline-block;background:#2A4D3A;color:#F7F4EE;padding:12px 20px;border-radius:4px;text-decoration:none;font-weight:500">
          Download PDF
        </a>
      </p>

      <p style="color:#7A756C;font-size:13px;line-height:1.6">
        Your reservation is held until <strong>${expiresAtLabel}</strong>. After
        that the spot may be offered to other customers.
      </p>

      <p style="color:#7A756C;font-size:12px;line-height:1.6;margin-top:24px">
        Need to change something? Reply to this email or call ${pickupLocation.phone ?? "us"}.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Your Rentzi reservation - ${booking.reference}`,
      html,
      ...(attachments.length > 0 ? { attachments } : {}),
    });
    if (error) console.error("[email] reservation-held send failed:", error);
  } catch (e) {
    console.error("[email] reservation-held send failed:", e);
  }
}

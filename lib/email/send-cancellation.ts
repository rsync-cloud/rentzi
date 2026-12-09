import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle, VehicleCategory, Location } from "@prisma/client";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";

export async function sendCancellationEmail({
  booking,
  vehicle,
  category,
  pickupLocation,
  refundAmount,
  refundPercent,
  refundStatus = "auto_processed",
}: {
  booking: Booking;
  vehicle?: (Vehicle & { category?: VehicleCategory | null; location?: Location | null }) | null;
  category?: VehicleCategory | null;
  pickupLocation: Location;
  returnLocation: Location;
  refundAmount: number;
  refundPercent: number;
  refundStatus?: "auto_processed" | "pending_review";
}) {
  const to = booking.guestEmail;
  if (!to) return;

  const vehicleLabel = vehicle
    ? `${vehicle.make} ${vehicle.model} (${vehicle.rego})`
    : (category?.name ?? "Category booking");

  let refundLine = `<p style="color:#7A756C;font-size:13px">No refund applies for this cancellation window.</p>`;
  if (refundAmount > 0) {
    if (refundStatus === "auto_processed") {
      refundLine = `<p style="margin:16px 0;padding:16px;background:#F0F8F2;border-left:3px solid #4A7C59;color:#1C1B18">
        <strong>Refund: ${formatNZD(refundAmount)} NZD</strong><br>
        <span style="font-size:13px;color:#7A756C">${refundPercent}% of ${formatNZD(booking.paidAmount)} paid.
        Refunds appear on your card within 5-10 business days.</span>
      </p>`;
    } else {
      refundLine = `<p style="margin:16px 0;padding:16px;background:#FBF3E5;border-left:3px solid #B8542A;color:#1C1B18">
        <strong>Refund pending: ${formatNZD(refundAmount)} NZD</strong><br>
        <span style="font-size:13px;color:#7A756C">${refundPercent}% of ${formatNZD(booking.paidAmount)} paid.
        Our team will process this refund within 2 business days. Once issued, it appears on your card within 5-10 business days.</span>
      </p>`;
    }
  }

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">RENTZI</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">Booking cancelled</h1>
      <p style="color:#7A756C;line-height:1.6">
        Hi ${booking.guestName ?? "there"} - your booking
        <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${booking.reference}</strong>
        has been cancelled.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7;margin-top:16px">
        <tr><td style="padding:10px;color:#7A756C;font-size:13px;border-bottom:1px solid #D6D2C7">Category / Vehicle</td>
            <td style="padding:10px;text-align:right">${vehicleLabel}</td></tr>
        <tr><td style="padding:10px;color:#7A756C;font-size:13px;border-bottom:1px solid #D6D2C7">Pickup</td>
            <td style="padding:10px;text-align:right">${fmtNZ(booking.pickupDate)} - ${pickupLocation.name}</td></tr>
      </table>

      ${refundLine}

      <p style="color:#7A756C;font-size:13px;line-height:1.6;margin-top:24px">
        Questions? Reply to this email or call ${pickupLocation.phone ?? "us"}.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Rentzi booking ${booking.reference} cancelled`,
      html,
    });
    if (error) console.error("[email] Cancellation send failed:", error);
  } catch (e) {
    console.error("[email] Cancellation send failed:", e);
  }
}

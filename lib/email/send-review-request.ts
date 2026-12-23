import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle } from "@prisma/client";
import { fmtNZ } from "@/lib/nz-time";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendReviewRequestEmail({
  booking,
  vehicle,
  reviewUrl,
}: {
  booking: Booking;
  vehicle: Vehicle | null;
  reviewUrl: string;
}) {
  const to = booking.guestEmail;
  if (!to) return;

  const vehicleLabel = vehicle
    ? escapeHtml(`${vehicle.make} ${vehicle.model}`)
    : "with us";
  const safeGuestName = escapeHtml(booking.guestName ?? "there");
  const safeRef = escapeHtml(booking.reference);
  const safeUrl = escapeHtml(reviewUrl);

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">
        RENTZI
      </p>
      <h1 style="font-family:Georgia,serif;font-size:28px;margin:0 0 16px">
        How was your rental?
      </h1>
      <p style="color:#7A756C;line-height:1.6;margin:0 0 24px">
        Hi ${safeGuestName} - thanks for renting ${vehicle ? `the ${vehicleLabel}` : vehicleLabel}.
        We'd love to hear how it went. Reviews help us keep the fleet in shape
        and help future customers choose.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7">
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Booking reference</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right;font-family:ui-monospace,monospace;font-weight:500">${safeRef}</td></tr>
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Vehicle</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right;font-weight:500">${vehicle ? vehicleLabel : "Assigned rental"}</td></tr>
        <tr><td style="padding:12px;color:#7A756C;font-size:13px">Rental dates</td>
            <td style="padding:12px;text-align:right">${fmtNZ(booking.pickupDate)} - ${fmtNZ(booking.returnDate)}</td></tr>
      </table>

      <p style="margin:24px 0">
        <a href="${safeUrl}" style="display:inline-block;background:#2A4D3A;color:#F7F4EE;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:500">
          Leave a review
        </a>
      </p>

      <p style="color:#7A756C;font-size:13px;line-height:1.6;margin:16px 0 0">
        This link is unique to your booking - please don't share it. If you didn't
        rent with us, you can safely ignore this email.
      </p>
    </div>
  `;

  const { error } = await getResend().emails.send({
    from: FROM_EMAIL,
    to,
    subject: `How was your ${vehicle ? `${vehicle.make} ${vehicle.model}` : "rental"}?`,
    html,
  });
  if (error) {
    console.error("[email] Review request failed:", error);
    throw new Error(`Resend review request error: ${error.message ?? JSON.stringify(error)}`);
  }
}

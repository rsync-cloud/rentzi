import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle } from "@prisma/client";
import { fmtNZ } from "@/lib/nz-time";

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

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">How was your rental?</h1>
      <p style="color:#7A756C;line-height:1.6">
        Hi ${booking.guestName ?? "there"} — thanks for renting ${vehicle ? `the ${vehicle.make} ${vehicle.model}` : "with us"}.
        We'd love to hear how it went. Reviews help us keep the fleet in shape
        and help future customers choose.
      </p>

      <p style="color:#7A756C;line-height:1.6">
        Booking <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${booking.reference}</strong>
        (${fmtNZ(booking.pickupDate)} - ${fmtNZ(booking.returnDate)})
      </p>

      <p style="margin:24px 0">
        <a href="${reviewUrl}" style="display:inline-block;background:#B8542A;color:#fff;padding:12px 24px;border-radius:4px;text-decoration:none;font-weight:500">
          Leave a review
        </a>
      </p>

      <p style="color:#7A756C;font-size:12px">
        The link is unique to your booking — please don't share it. If you didn't
        rent with us, ignore this email.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: `How was your ${vehicle ? `${vehicle.make} ${vehicle.model}` : "rental"}?`,
      html,
    });
    if (error) console.error("[email] Review request failed:", error);
  } catch (e) {
    console.error("[email] Review request failed:", e);
  }
}

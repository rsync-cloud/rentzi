import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, Vehicle, VehicleCategory, Location } from "@prisma/client";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { generateBookingPdfBuffer } from "@/lib/pdf/generate-booking-pdf";

type Data = {
  booking: Booking;
  vehicle?: (Vehicle & { category?: VehicleCategory | null; location?: Location | null }) | null;
  category?: VehicleCategory | null;
  pickupLocation: Location;
  returnLocation: Location;
};

export async function sendBookingConfirmationEmail({
  booking,
  vehicle,
  category,
  pickupLocation,
  returnLocation,
}: Data) {
  const to = booking.guestEmail;
  if (!to) {
    console.warn("[email] No guest email for booking", booking.reference);
    return;
  }

  const effectiveCategory = category ?? vehicle?.category ?? null;
  const vehicleLabel = vehicle
    ? `${vehicle.make} ${vehicle.model}${vehicle.rego ? ` (${vehicle.rego})` : ""}`
    : `${effectiveCategory?.name ?? "Category booking"} (assigned prior to pickup)`;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://rentzi.co.nz";
  const pdfUrl = booking.accessToken
    ? `${appUrl}/api/bookings/${booking.id}/pdf?token=${encodeURIComponent(booking.accessToken)}`
    : `${appUrl}/booking/${booking.id}/receipt`;

  let attachments: { filename: string; content: Buffer }[] = [];
  try {
    const generated = await generateBookingPdfBuffer(booking.id);
    if (generated) {
      attachments = [
        {
          filename: `rentzi-booking-${booking.reference}.pdf`,
          content: generated.buffer,
        },
      ];
    }
  } catch (e) {
    console.error("[email] Booking PDF generation failed:", e);
  }

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">
        RENTZI
      </p>
      <h1 style="font-family:Georgia,serif;font-size:28px;margin:0 0 16px">
        Your booking is confirmed
      </h1>
      <p style="color:#7A756C;line-height:1.6;margin:0 0 24px">
        Thanks ${booking.guestName ?? "there"} - we've confirmed your booking and attached your official PDF confirmation &amp; tax receipt.
        Your reference is <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${booking.reference}</strong>.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7">
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Vehicle / Category</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right;font-weight:500">${vehicleLabel}</td></tr>
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Pickup</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right">${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}<br><span style="color:#7A756C;font-size:12px">${pickupLocation.name} - ${pickupLocation.address ?? ""}</span></td></tr>
        <tr><td style="padding:12px;border-bottom:1px solid #D6D2C7;color:#7A756C;font-size:13px">Return</td>
            <td style="padding:12px;border-bottom:1px solid #D6D2C7;text-align:right">${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}<br><span style="color:#7A756C;font-size:12px">${returnLocation.name}</span></td></tr>
        <tr><td style="padding:12px;color:#7A756C;font-size:13px">Total amount</td>
            <td style="padding:12px;text-align:right;font-family:ui-monospace,monospace;font-weight:500">${formatNZD(booking.totalAmount)}</td></tr>
      </table>

      <p style="margin:24px 0">
        <a href="${pdfUrl}" style="display:inline-block;background:#2A4D3A;color:#F7F4EE;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:500">
          Download Booking PDF
        </a>
      </p>

      <p style="color:#7A756C;font-size:13px;line-height:1.6;margin:16px 0 0">
        Bring your driver licence and this reference to the desk. Free
        cancellation up to 48 hours before pickup. Need to change something?
        Reply to this email or call ${pickupLocation.phone ?? "us"}.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Rentzi booking ${booking.reference} confirmed`,
      html,
      ...(attachments.length > 0 ? { attachments } : {}),
    });
    if (error) console.error("[email] Customer send failed:", error);
  } catch (e) {
    console.error("[email] Customer send failed:", e);
  }

  try {
    const businessSetting = await prisma.setting.findUnique({ where: { key: "business" } });
    const ownerEmail = (businessSetting?.valueJson as { ownerEmail?: string } | null)?.ownerEmail;
    if (ownerEmail) {
      const ownerHtml = `
        <h2>New booking ${booking.reference}</h2>
        <table style="border-collapse:collapse;font-family:sans-serif;font-size:14px">
          <tr><td style="padding:6px;color:#7A756C">Vehicle / Category</td><td style="padding:6px">${vehicleLabel}</td></tr>
          <tr><td style="padding:6px;color:#7A756C">Customer</td><td style="padding:6px">${booking.guestName ?? "Guest"}</td></tr>
          <tr><td style="padding:6px;color:#7A756C">Email</td><td style="padding:6px">${booking.guestEmail ?? "-"}</td></tr>
          <tr><td style="padding:6px;color:#7A756C">Phone</td><td style="padding:6px">${booking.guestPhone ?? "-"}</td></tr>
          <tr><td style="padding:6px;color:#7A756C">Pickup</td><td style="padding:6px">${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)} - ${pickupLocation.name}</td></tr>
          <tr><td style="padding:6px;color:#7A756C">Return</td><td style="padding:6px">${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)} - ${returnLocation.name}</td></tr>
          <tr><td style="padding:6px;color:#7A756C">Total</td><td style="padding:6px;font-family:monospace">${formatNZD(booking.totalAmount)}</td></tr>
        </table>
      `;
      const { error } = await getResend().emails.send({
        from: FROM_EMAIL,
        to: ownerEmail,
        subject: `[NEW BOOKING] ${booking.reference} - ${formatNZD(booking.totalAmount)}`,
        html: ownerHtml,
        ...(attachments.length > 0 ? { attachments } : {}),
      });
      if (error) console.error("[email] Owner send failed:", error);
    }
  } catch (e) {
    console.error("[email] Owner send failed:", e);
  }
}

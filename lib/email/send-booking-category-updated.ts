import { getResend, FROM_EMAIL } from "./resend";
import type { Booking, VehicleCategory, Location } from "@prisma/client";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

type CategoryUpdateEmailData = {
  booking: Booking;
  previousCategoryName: string;
  newCategory: VehicleCategory;
  pickupLocation: Location;
  returnLocation: Location;
  previousTotalAmount: number;
};

export async function sendBookingCategoryUpdatedEmail({
  booking,
  previousCategoryName,
  newCategory,
  pickupLocation,
  returnLocation,
  previousTotalAmount,
}: CategoryUpdateEmailData) {
  const rawEmail = booking.guestEmail?.trim() ?? "";
  if (!rawEmail || !isValidEmail(rawEmail)) {
    return { sent: false, reason: "missing_email" as const };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const pdfUrl = booking.accessToken
    ? `${appUrl}/api/bookings/${encodeURIComponent(booking.id)}/pdf?token=${encodeURIComponent(booking.accessToken)}&docType=invoice`
    : `${appUrl}/booking/${encodeURIComponent(booking.id)}/receipt`;

  let attachments: { filename: string; content: Buffer }[] = [];
  try {
    const { generateBookingPdfBuffer } = await import("@/lib/pdf/generate-booking-pdf");
    const generated = await generateBookingPdfBuffer(booking.id, "invoice");
    if (generated) {
      attachments = [
        {
          filename: `rentzi-invoice-${booking.reference}.pdf`,
          content: generated.buffer,
        },
      ];
    }
  } catch (err) {
    console.error("[email] Updated invoice PDF generation failed:", err);
  }

  const safeName = escapeHtml(booking.guestName?.trim() || "there");
  const safeRef = escapeHtml(booking.reference);
  const safePrevCat = escapeHtml(previousCategoryName);
  const safeNewCat = escapeHtml(newCategory.name);
  const safePickupLoc = escapeHtml(pickupLocation.name);
  const safeReturnLoc = escapeHtml(returnLocation.name);
  const safePdfUrl = escapeHtml(pdfUrl);

  const balanceDelta = booking.totalAmount - previousTotalAmount;
  const remainingBalance = Math.max(0, booking.totalAmount - booking.paidAmount);
  const refundDue = Math.max(0, booking.paidAmount - booking.totalAmount);

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F2F0EA;padding:32px;color:#0B3048">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#0B3048;font-weight:700;margin:0 0 8px">
        RENTZI · UPDATED INVOICE
      </p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 14px;color:#0B3048">
        Your vehicle category &amp; invoice have been updated
      </h1>
      <p style="color:#385163;line-height:1.6;margin:0 0 22px">
        Hi ${safeName} — your booking <strong style="font-family:ui-monospace,monospace;color:#0B3048">${safeRef}</strong> has been updated from <strong>${safePrevCat}</strong> to <strong>${safeNewCat}</strong>. Your updated PDF invoice is attached.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D9D6CE">
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">Previous category</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right;color:#385163">${safePrevCat}</td>
        </tr>
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">New category</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right;font-weight:700;color:#0B3048">${safeNewCat} (${formatNZD(newCategory.defaultDailyRate)}/day)</td>
        </tr>
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">Pickup</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right">${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}<br><span style="color:#385163;font-size:12px">${safePickupLoc}</span></td>
        </tr>
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">Return</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right">${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}<br><span style="color:#385163;font-size:12px">${safeReturnLoc}</span></td>
        </tr>
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">Previous total</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right;font-family:ui-monospace,monospace">${formatNZD(previousTotalAmount)}</td>
        </tr>
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">Rate change</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right;font-family:ui-monospace,monospace;font-weight:600">${balanceDelta >= 0 ? "+" : "-"}${formatNZD(Math.abs(balanceDelta))}</td>
        </tr>
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">Updated total (incl. GST)</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right;font-family:ui-monospace,monospace;font-weight:700;color:#0B3048">${formatNZD(booking.totalAmount)}</td>
        </tr>
        <tr>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;color:#385163;font-size:13px">Paid to date</td>
          <td style="padding:11px 12px;border-bottom:1px solid #D9D6CE;text-align:right;font-family:ui-monospace,monospace">${formatNZD(booking.paidAmount)}</td>
        </tr>
        <tr>
          <td style="padding:11px 12px;color:#385163;font-size:13px">${refundDue > 0 ? "Overpaid / refund due" : "Remaining balance"}</td>
          <td style="padding:11px 12px;text-align:right;font-family:ui-monospace,monospace;font-weight:700">${formatNZD(refundDue > 0 ? refundDue : remainingBalance)}</td>
        </tr>
      </table>

      <p style="margin:22px 0">
        <a href="${safePdfUrl}" style="display:inline-block;background:#0B3048;color:#F2F0EA;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:700">
          View Updated Invoice PDF
        </a>
      </p>

      <p style="color:#385163;font-size:13px;line-height:1.6;margin:14px 0 0">
        Questions about your updated category or invoice? Reply to this email or contact our team with reference <strong>${safeRef}</strong>.
      </p>
    </div>
  `;

  const { error } = await getResend().emails.send({
    from: FROM_EMAIL,
    to: rawEmail,
    subject: `Updated Invoice · Rentzi booking ${booking.reference} (${newCategory.name})`,
    html,
    ...(attachments.length > 0 ? { attachments } : {}),
  });

  if (error) {
    console.error("[email] Category update invoice email failed:", error);
    return { sent: false, reason: "send_failed" as const };
  }

  return { sent: true, hasAttachment: attachments.length > 0 };
}

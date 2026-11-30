import { getResend, FROM_EMAIL } from "./resend";

export async function sendQuoteEmail(args: {
  fullName: string;
  email: string;
  reference: string;
  categoryName: string;
  days: number;
  totalLabel: string;
  expiresAtLabel: string;
  quoteId: string;
  accessToken: string;
  pdfBuffer: Buffer;
}) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const downloadUrl = `${appUrl}/api/quotes/${args.quoteId}/pdf?token=${args.accessToken}`;

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:620px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <div style="border-bottom:2px solid #2A4D3A;padding-bottom:14px;margin-bottom:20px">
        <p style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#B8542A;margin:0 0 4px;font-weight:600">FERNDRIVE · NEW ZEALAND VEHICLE RENTAL</p>
        <h1 style="font-family:Georgia,serif;font-size:26px;margin:0;color:#1C1B18">Your Rental Quote (${args.reference})</h1>
      </div>

      <p style="color:#4F4B43;line-height:1.65;margin:0 0 18px;font-size:14px">
        Hi ${args.fullName},<br/>
        Thank you for requesting an estimate with FernDrive. Please find your itemized rental quote for a <strong>${args.categoryName}</strong> (${args.days} day${args.days === 1 ? "" : "s"}) attached as a PDF.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7;margin:18px 0">
        <tr>
          <td style="padding:12px 14px;color:#6E695F;font-size:13px;border-bottom:1px solid #D6D2C7">Quote Reference</td>
          <td style="padding:12px 14px;text-align:right;font-family:ui-monospace,monospace;font-weight:600;font-size:13px;border-bottom:1px solid #D6D2C7">${args.reference}</td>
        </tr>
        <tr>
          <td style="padding:12px 14px;color:#6E695F;font-size:13px;border-bottom:1px solid #D6D2C7">Vehicle Category &amp; Term</td>
          <td style="padding:12px 14px;text-align:right;font-size:13px;border-bottom:1px solid #D6D2C7">${args.categoryName} · ${args.days} day${args.days === 1 ? "" : "s"}</td>
        </tr>
        <tr>
          <td style="padding:12px 14px;color:#6E695F;font-size:13px;border-bottom:1px solid #D6D2C7">Estimated Total (GST Incl.)</td>
          <td style="padding:12px 14px;text-align:right;font-family:ui-monospace,monospace;font-weight:700;font-size:14px;color:#2A4D3A;border-bottom:1px solid #D6D2C7">${args.totalLabel}</td>
        </tr>
        <tr>
          <td style="padding:12px 14px;color:#6E695F;font-size:13px">Valid Until</td>
          <td style="padding:12px 14px;text-align:right;font-size:13px;color:#B8542A;font-weight:600">${args.expiresAtLabel}</td>
        </tr>
      </table>

      <p style="margin:24px 0">
        <a href="${downloadUrl}" style="display:inline-block;background:#2A4D3A;color:#F7F4EE;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:600;font-size:13px">
          Download Quote PDF
        </a>
      </p>

      <p style="color:#6E695F;font-size:12px;line-height:1.6;margin:20px 0 0;border-top:1px solid #D6D2C7;padding-top:14px">
        Ready to book or have questions? Reply to this email or call our branches on 09 555 0100 (Auckland) or 07 555 0200 (Hamilton).
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: args.email,
      subject: `FernDrive Quote ${args.reference} - ${args.categoryName} (${args.totalLabel})`,
      html,
      attachments: [
        {
          filename: `ferndrive-quote-${args.reference}.pdf`,
          content: args.pdfBuffer,
        },
      ],
    });
    if (error) console.error("[email] Quote send failed:", error);
  } catch (e) {
    console.error("[email] Quote send failed:", e);
  }
}

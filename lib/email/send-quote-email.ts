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
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">Your quote is attached</h1>
      <p style="color:#7A756C;line-height:1.6;margin:0 0 16px">
        Thanks ${args.fullName} - here's your estimate for a
        <strong>${args.categoryName}</strong> for <strong>${args.days} day${args.days === 1 ? "" : "s"}</strong>.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7;margin:16px 0">
        <tr><td style="padding:12px;color:#7A756C;font-size:13px">Reference</td>
            <td style="padding:12px;text-align:right;font-family:ui-monospace,monospace">${args.reference}</td></tr>
        <tr><td style="padding:12px;color:#7A756C;font-size:13px;border-top:1px solid #D6D2C7">Estimated total</td>
            <td style="padding:12px;text-align:right;font-family:ui-monospace,monospace;font-weight:600">${args.totalLabel}</td></tr>
        <tr><td style="padding:12px;color:#7A756C;font-size:13px;border-top:1px solid #D6D2C7">Valid until</td>
            <td style="padding:12px;text-align:right">${args.expiresAtLabel}</td></tr>
      </table>

      <p style="margin:24px 0">
        <a href="${downloadUrl}" style="display:inline-block;background:#B8542A;color:#fff;padding:12px 24px;border-radius:4px;text-decoration:none;font-weight:500">
          Download PDF quote
        </a>
      </p>

      <p style="color:#7A756C;font-size:13px;line-height:1.6">
        To book this quote, reply to this email or call us on 09 555 0100 (Auckland) / 07 555 0200 (Hamilton).
        The full PDF is attached to this email as well.
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: args.email,
      subject: `Your FernDrive quote - ${args.reference}`,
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

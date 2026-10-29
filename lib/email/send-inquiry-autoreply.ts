import { getResend, FROM_EMAIL } from "./resend";

export async function sendInquiryAutoReply(args: {
  fullName: string;
  email: string;
  phone: string;
  vehicleNeed: string;
  pickupDateLabel: string;
  returnDateLabel: string;
  location: string;
}) {
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">We've got your inquiry</h1>
      <p style="color:#7A756C;line-height:1.6;margin:0 0 16px">
        Thanks ${args.fullName} - your request has landed and we'll call you back
        on <strong style="font-family:ui-monospace,monospace;color:#1C1B18">${args.phone}</strong>
        within one business hour.
      </p>

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #D6D2C7;margin:16px 0">
        <tr><td style="padding:10px;color:#7A756C;font-size:13px;border-bottom:1px solid #D6D2C7">You need</td>
            <td style="padding:10px;text-align:right">${args.vehicleNeed}</td></tr>
        <tr><td style="padding:10px;color:#7A756C;font-size:13px;border-bottom:1px solid #D6D2C7">Pickup</td>
            <td style="padding:10px;text-align:right">${args.pickupDateLabel} - ${args.location}</td></tr>
        <tr><td style="padding:10px;color:#7A756C;font-size:13px">Return</td>
            <td style="padding:10px;text-align:right">${args.returnDateLabel}</td></tr>
      </table>

      <p style="color:#7A756C;font-size:13px;line-height:1.6;margin-top:24px">
        If you'd rather not wait, call us directly:
      </p>
      <p style="color:#1C1B18;font-size:14px;margin:8px 0">
        Auckland: <strong>09 555 0100</strong><br>
        Hamilton: <strong>07 555 0200</strong>
      </p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: args.email,
      subject: "We've got your FernDrive inquiry",
      html,
    });
    if (error) console.error("[email] Inquiry autoreply failed:", error);
  } catch (e) {
    console.error("[email] Inquiry autoreply failed:", e);
  }
}

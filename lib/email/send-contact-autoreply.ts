import { getResend, FROM_EMAIL } from "./resend";

export async function sendContactAutoReply({
  fullName,
  email,
}: {
  fullName: string;
  email: string;
}) {
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">FERNDRIVE</p>
      <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 16px">Thanks for reaching out.</h1>
      <p style="color:#7A756C;line-height:1.6">
        Hi ${fullName}, we've received your message and will reply within one
        business hour during opening times.
      </p>
      <p style="color:#7A756C;line-height:1.6">
        For anything urgent, call us directly:
      </p>
      <p style="font-family:ui-monospace,monospace;color:#1C1B18;font-size:15px;line-height:1.8">
        Auckland: 09 555 0100<br/>
        Hamilton: 07 555 0200
      </p>
      <p style="color:#7A756C;line-height:1.6;margin-top:24px">- The FernDrive team</p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: "We've received your message - FernDrive",
      html,
    });
    if (error) console.error("[email] contact autoreply failed:", error);
  } catch (e) {
    console.error("[email] contact autoreply failed:", e);
  }
}

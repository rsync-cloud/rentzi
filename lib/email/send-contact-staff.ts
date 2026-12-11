import { getResend, FROM_EMAIL } from "./resend";

export async function sendContactStaff({
  ownerEmail,
  fullName,
  phone,
  email,
  message,
  leadId,
}: {
  ownerEmail: string;
  fullName: string;
  phone: string;
  email: string | null;
  message: string;
  leadId: string;
}) {
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#B8542A;margin:0 0 8px">NEW CONTACT MESSAGE</p>
      <h1 style="font-family:Georgia,serif;font-size:24px;margin:0 0 16px">${fullName}</h1>

      <p style="line-height:1.8;color:#1C1B18">
        <strong>Phone:</strong> <a href="tel:${phone.replace(/\s+/g, "")}" style="color:#B8542A">${phone}</a><br/>
        ${email ? `<strong>Email:</strong> <a href="mailto:${email}" style="color:#B8542A">${email}</a><br/>` : ""}
      </p>

      <div style="background:#FFFFFF;border-left:3px solid #B8542A;padding:16px;margin:16px 0">
        <p style="color:#1C1B18;line-height:1.6;white-space:pre-wrap;margin:0">${message}</p>
      </div>

      <p style="margin-top:24px">
        <a href="https://admin.rentzi.co.nz/admin/notifications"
           style="display:inline-block;background:#B8542A;color:#fff;padding:10px 20px;border-radius:4px;text-decoration:none;font-weight:500">
          View in admin
        </a>
      </p>

      <p style="color:#7A756C;font-size:11px;margin-top:24px">Lead ID: ${leadId}</p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: ownerEmail,
      subject: `Contact message - ${fullName}`,
      html,
    });
    if (error) console.error("[email] contact staff failed:", error);
  } catch (e) {
    console.error("[email] contact staff failed:", e);
  }
}

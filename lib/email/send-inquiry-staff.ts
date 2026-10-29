import { getResend, FROM_EMAIL } from "./resend";

export async function sendInquiryStaffNotification(args: {
  ownerEmail: string;
  fullName: string;
  phone: string;
  email: string | null;
  vehicleNeed: string;
  pickupDateLabel: string;
  returnDateLabel: string;
  location: string;
  message: string | null;
  leadId: string;
}) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;color:#1C1B18">
      <h2 style="font-family:Georgia,serif;font-size:20px;margin:0 0 12px">New website inquiry</h2>
      <table style="border-collapse:collapse;font-size:14px">
        <tr><td style="padding:4px 12px 4px 0;color:#7A756C">Name</td><td>${args.fullName}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#7A756C">Phone</td><td><strong>${args.phone}</strong></td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#7A756C">Email</td><td>${args.email ?? "-"}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#7A756C">Needs</td><td>${args.vehicleNeed}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#7A756C">Location</td><td>${args.location}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#7A756C">Dates</td><td>${args.pickupDateLabel} → ${args.returnDateLabel}</td></tr>
        ${args.message ? `<tr><td style="padding:4px 12px 4px 0;color:#7A756C;vertical-align:top">Message</td><td>${args.message}</td></tr>` : ""}
      </table>
      <p style="margin-top:20px">
        <a href="${appUrl}/admin/inquiries" style="background:#B8542A;color:#fff;padding:10px 20px;border-radius:4px;text-decoration:none;display:inline-block">
          Open in admin
        </a>
      </p>
      <p style="color:#7A756C;font-size:12px;margin-top:20px">Reference: ${args.leadId}</p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: args.ownerEmail,
      subject: `[INQUIRY] ${args.fullName} - ${args.vehicleNeed} (${args.phone})`,
      html,
    });
    if (error) console.error("[email] Staff notification failed:", error);
  } catch (e) {
    console.error("[email] Staff notification failed:", e);
  }
}

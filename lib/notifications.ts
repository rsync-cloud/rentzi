import { prisma } from "@/lib/prisma";
import { getBusinessInfo, getNotificationQuietHours, NOTIFICATION_PRIORITY_TYPES } from "@/lib/settings";
import { getResend, FROM_EMAIL } from "@/lib/email/resend";

export type NotifyArgs = {
  type: string;         // "booking_confirmed", "customer_cancelled", etc.
  title: string;
  body?: string;
  link?: string;
  email?: boolean;      // also send email to ownerEmail (respects quiet hours unless priority)
};

function isInQuietHours(now: Date, start: string, end: string): boolean {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const minutesNow = now.getUTCHours() * 60 + now.getUTCMinutes();

  // Convert NZ times to UTC minutes for comparison
  // Quiet hours are defined in NZ time; convert both to NZ minutes
  const nzFormatter = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const [nzh, nzm] = nzFormatter.format(now).split(":").map(Number);
  const nzMinutes = nzh * 60 + nzm;

  const startMinutes = sh * 60 + sm;
  const endMinutes = eh * 60 + em;

  if (startMinutes <= endMinutes) {
    // Same-day window (e.g. 09:00 to 17:00)
    return nzMinutes >= startMinutes && nzMinutes < endMinutes;
  } else {
    // Overnight window (e.g. 21:00 to 07:00)
    return nzMinutes >= startMinutes || nzMinutes < endMinutes;
  }
}

/**
 * Central staff notification helper.
 * 1. Inserts Notification rows for all active staff.
 * 2. If email: true and not in quiet hours (or priority type), sends email to ownerEmail.
 * 3. Priority types bypass quiet hours — always send.
 */
export async function notifyStaff(args: NotifyArgs): Promise<void> {
  // 1. In-app notifications for all active staff
  try {
    const staff = await prisma.profile.findMany({
      where: { role: { in: ["super_admin", "manager", "staff"] } },
      select: { id: true },
    });
    if (staff.length > 0) {
      await prisma.notification.createMany({
        data: staff.map((s) => ({
          userId: s.id,
          type: args.type,
          title: args.title,
          body: args.body ?? null,
          link: args.link ?? null,
        })),
      });
    }
  } catch (e) {
    console.error("[notifications] in-app insert failed:", e);
  }

  // 2. Email (respect quiet hours unless priority)
  if (args.email) {
    const isPriority = NOTIFICATION_PRIORITY_TYPES.has(args.type);
    const now = new Date();

    let shouldSendNow = isPriority;
    if (!isPriority) {
      try {
        const quiet = await getNotificationQuietHours();
        shouldSendNow = !isInQuietHours(now, quiet.start, quiet.end);
      } catch {
        shouldSendNow = true; // fail open
      }
    }

    if (shouldSendNow) {
      try {
        const business = await getBusinessInfo();
        if (!business.ownerEmail) return;

        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
        const linkUrl = args.link ? `${appUrl}${args.link}` : null;

        const html = `
          <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
            <p style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${isPriority ? "#A93628" : "#B8542A"};margin:0 0 8px">
              ${isPriority ? "PRIORITY" : "FERNDRIVE ADMIN"}
            </p>
            <h1 style="font-family:Georgia,serif;font-size:22px;margin:0 0 12px">${args.title}</h1>
            ${args.body ? `<p style="color:#7A756C;line-height:1.6;margin:0 0 16px;white-space:pre-wrap">${args.body}</p>` : ""}
            ${linkUrl ? `<p style="margin:24px 0"><a href="${linkUrl}" style="display:inline-block;background:#B8542A;color:#fff;padding:10px 20px;border-radius:4px;text-decoration:none;font-weight:500">Open in admin</a></p>` : ""}
            <p style="color:#7A756C;font-size:11px;margin-top:24px">Notification type: ${args.type}</p>
          </div>
        `;

        const { error } = await getResend().emails.send({
          from: FROM_EMAIL,
          to: business.ownerEmail,
          subject: `${isPriority ? "[PRIORITY] " : ""}${args.title}`,
          html,
        });
        if (error) console.error("[notifications] email failed:", error);
      } catch (e) {
        console.error("[notifications] email failed:", e);
      }
    }
  }
}

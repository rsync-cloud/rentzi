export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { syncOverdueNotificationsForUser } from "@/lib/admin/sync-overdue-notifications";
import { NotificationsInbox } from "@/components/admin/notifications-inbox";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  await syncOverdueNotificationsForUser(auth.user.id);

  const notifications = await prisma.notification.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const formatter = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const initialItems = notifications.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    link: n.link,
    read: n.read,
    createdAtLabel: formatter.format(n.createdAt),
  }));

  return (
    <div className="space-y-5">
      <header>
        <p className="eyebrow">ADMIN INBOX</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">
          Notifications
        </h1>
        <p className="mt-1 text-sm text-stone">
          Operational alerts, booking updates, and overdue return notices.
        </p>
      </header>

      <NotificationsInbox initialItems={initialItems} />
    </div>
  );
}

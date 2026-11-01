import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { MarkAllReadButton } from "@/components/admin/mark-all-read-button";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const notifications = await prisma.notification.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">INBOX</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Notifications</h1>
          <p className="mt-1 text-sm text-stone">
            {notifications.length} total · {unread} unread
          </p>
        </div>
        {unread > 0 && <MarkAllReadButton />}
      </header>

      {notifications.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          No notifications yet.
        </div>
      ) : (
        <ul className="divide-y divide-fog/60 rounded-sm border border-fog bg-white">
          {notifications.map((n) => (
            <li key={n.id} className={`border-l-2 ${n.read ? "border-transparent" : "border-rust"} p-4`}>
              {n.link ? (
                <Link href={n.link} className="block hover:bg-bone/40">
                  <p className={`text-sm ${n.read ? "text-stone" : "font-medium text-ink"}`}>{n.title}</p>
                  {n.body && <p className="mt-1 text-xs text-stone">{n.body}</p>}
                  <p className="mt-1 text-[10px] text-stone/70">
                    {new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "short", timeStyle: "short" }).format(n.createdAt)}
                  </p>
                </Link>
              ) : (
                <div>
                  <p className={`text-sm ${n.read ? "text-stone" : "font-medium text-ink"}`}>{n.title}</p>
                  {n.body && <p className="mt-1 text-xs text-stone">{n.body}</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { markAllNotificationsRead, markNotificationRead } from "@/app/(admin)/admin/(shell)/notifications/actions";

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
};

export function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pending, startTransition] = useTransition();

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/notifications/recent", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items: Notification[]; unread: number };
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (open) load();
  }, [open]);

  function markRead(id: string) {
    startTransition(async () => {
      await markNotificationRead(id);
      await load();
      router.refresh();
    });
  }

  function markAllRead() {
    startTransition(async () => {
      await markAllNotificationsRead();
      await load();
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-xl border border-fog bg-bone p-2 text-ink transition-colors hover:border-stone hover:bg-white"
        aria-label="Notifications"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rust px-1 text-[9px] font-bold text-white shadow-2xs">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-40 mt-2 w-96 max-w-[calc(100vw-2rem)] rounded-2xl border border-fog bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-fog px-4 py-3">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-ink">Notifications</p>
                {unread > 0 && (
                  <span className="rounded-full bg-rust/10 px-2 py-0.5 text-[10px] font-semibold text-rust">
                    {unread} unread
                  </span>
                )}
              </div>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={pending}
                  className="text-xs font-semibold text-rust hover:underline disabled:opacity-60"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {loading && items.length === 0 ? (
                <p className="p-4 text-sm text-stone">Loading...</p>
              ) : items.length === 0 ? (
                <p className="p-4 text-sm text-stone">No notifications yet.</p>
              ) : (
                <ul className="divide-y divide-fog/70">
                  {items.slice(0, 10).map((n) => (
                    <li
                      key={n.id}
                      className={`border-l-2 ${n.read ? "border-transparent" : "border-rust bg-rust/5"} px-4 py-3 transition-colors hover:bg-bone/70`}
                    >
                      {n.link ? (
                        <Link
                          href={n.link}
                          onClick={() => {
                            if (!n.read) markRead(n.id);
                          }}
                          className="block"
                        >
                          <p className={`text-sm ${n.read ? "text-stone" : "font-semibold text-ink"}`}>{n.title}</p>
                          {n.body && <p className="mt-0.5 text-xs text-stone">{n.body}</p>}
                          <p className="mt-1 text-[10px] font-medium text-stone/80">{formatTimeAgo(n.createdAt)}</p>
                        </Link>
                      ) : (
                        <div
                          onClick={() => {
                            if (!n.read) markRead(n.id);
                          }}
                        >
                          <p className={`text-sm ${n.read ? "text-stone" : "font-semibold text-ink"}`}>{n.title}</p>
                          {n.body && <p className="mt-0.5 text-xs text-stone">{n.body}</p>}
                          <p className="mt-1 text-[10px] font-medium text-stone/80">{formatTimeAgo(n.createdAt)}</p>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-fog p-2">
              <Link
                href="/admin/notifications"
                onClick={() => setOpen(false)}
                className="block w-full rounded-xl px-3 py-2 text-center text-xs font-semibold text-rust transition-colors hover:bg-bone"
              >
                View all notifications
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function formatTimeAgo(isoString: string): string {
  const now = Date.now();
  const then = new Date(isoString).getTime();
  const diffMin = Math.floor((now - then) / 60_000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

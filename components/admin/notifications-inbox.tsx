"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { markAllNotificationsRead, markNotificationRead } from "@/app/(admin)/admin/(shell)/notifications/actions";

export type InboxNotification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAtLabel: string;
};

function typeBadge(type: string): { label: string; style: string } {
  if (type.includes("overdue") || type.includes("cancel")) {
    return { label: "Alert", style: "border-rose-400 bg-rose-100 text-rose-950" };
  }
  if (type.includes("booking") || type.includes("payment")) {
    return { label: "Booking", style: "border-emerald-400 bg-emerald-100 text-emerald-950" };
  }
  if (type.includes("inquiry") || type.includes("quote")) {
    return { label: "Customer", style: "border-sky-400 bg-sky-100 text-sky-950" };
  }
  return { label: "System", style: "border-slate-300 bg-slate-100 text-slate-800" };
}

export function NotificationsInbox({ initialItems }: { initialItems: InboxNotification[] }) {
  const router = useRouter();
  const [items, setItems] = useState<InboxNotification[]>(initialItems);
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [search, setSearch] = useState("");
  const [pending, startTransition] = useTransition();

  const unreadCount = useMemo(() => items.filter((i) => !i.read).length, [items]);
  const readCount = items.length - unreadCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "unread" && item.read) return false;
      if (filter === "read" && !item.read) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.body && item.body.toLowerCase().includes(q)) ||
        item.type.toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  function handleMarkRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    startTransition(async () => {
      await markNotificationRead(id);
      router.refresh();
    });
  }

  function handleMarkAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    startTransition(async () => {
      await markAllNotificationsRead();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fog bg-white p-4 shadow-2xs">
        <div className="inline-flex rounded-xl border border-fog bg-bone p-1 text-xs">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
              filter === "all" ? "bg-bush text-bone" : "text-stone hover:text-ink"
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
              filter === "unread" ? "bg-bush text-bone" : "text-stone hover:text-ink"
            }`}
          >
            Unread ({unreadCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("read")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
              filter === "read" ? "bg-bush text-bone" : "text-stone hover:text-ink"
            }`}
          >
            Read ({readCount})
          </button>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notifications..."
            className="w-full max-w-xs rounded-xl border border-fog bg-bone px-3.5 py-2 text-xs text-ink"
          />
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={pending}
              className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
            >
              {pending ? "Updating..." : "Mark all read"}
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-fog bg-white p-10 text-center text-sm text-stone shadow-2xs">
          {items.length === 0
            ? "No notifications yet."
            : "No notifications match your current filter."}
        </div>
      ) : (
        <ul className="divide-y divide-fog/70 overflow-hidden rounded-2xl border border-fog bg-white shadow-2xs">
          {filtered.map((n) => {
            const badge = typeBadge(n.type);
            return (
              <li
                key={n.id}
                className={`flex items-start justify-between gap-4 border-l-4 px-5 py-4 transition-colors ${
                  n.read
                    ? "border-transparent bg-white hover:bg-bone/40"
                    : "border-rust bg-rust/5 hover:bg-rust/10"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badge.style}`}
                    >
                      {badge.label}
                    </span>
                    {!n.read && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rust">
                        <span className="h-2 w-2 rounded-full bg-rust" />
                        Unread
                      </span>
                    )}
                    <span className="text-[11px] text-stone">{n.createdAtLabel}</span>
                  </div>

                  {n.link ? (
                    <Link
                      href={n.link}
                      onClick={() => {
                        if (!n.read) handleMarkRead(n.id);
                      }}
                      className="group mt-1.5 block"
                    >
                      <p
                        className={`text-sm group-hover:text-rust ${
                          n.read ? "font-medium text-stone" : "font-semibold text-ink"
                        }`}
                      >
                        {n.title}
                      </p>
                      {n.body && <p className="mt-1 text-xs leading-relaxed text-stone">{n.body}</p>}
                    </Link>
                  ) : (
                    <div className="mt-1.5">
                      <p className={`text-sm ${n.read ? "font-medium text-stone" : "font-semibold text-ink"}`}>
                        {n.title}
                      </p>
                      {n.body && <p className="mt-1 text-xs leading-relaxed text-stone">{n.body}</p>}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="rounded-xl border border-fog bg-bone px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-stone hover:bg-white"
                    >
                      Mark read
                    </button>
                  )}
                  {n.link && (
                    <Link
                      href={n.link}
                      onClick={() => {
                        if (!n.read) handleMarkRead(n.id);
                      }}
                      className="rounded-xl border border-ink px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
                    >
                      Open &rarr;
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

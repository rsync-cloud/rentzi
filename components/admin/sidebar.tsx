"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FernMark } from "@/components/brand/fern-mark";
import { BookingsBadge } from "@/components/admin/bookings-badge";
import { ScheduleBadge } from "@/components/admin/schedule-badge";
import { UnallocatedBadge } from "@/components/admin/unallocated-badge";

type Role = "super_admin" | "manager" | "staff" | "read_only";

type Item = {
  href: string;
  label: string;
  group: string;
  exact?: boolean;
  roles?: Role[];
};

const items: Item[] = [
  { href: "/admin", label: "Dashboard", group: "Operations", exact: true },
  { href: "/admin/reservations", label: "Reservations", group: "Operations" },
  { href: "/admin/bookings", label: "Bookings", group: "Operations", exact: true },
  { href: "/admin/bookings/unallocated", label: "Unallocated", group: "Operations" },
  { href: "/admin/pickups", label: "Day's Schedule", group: "Operations" },

  { href: "/admin/vehicles", label: "Vehicles", group: "Fleet" },
  { href: "/admin/categories", label: "Category", group: "Fleet", roles: ["super_admin", "manager"] },
  { href: "/admin/extras", label: "Extras", group: "Fleet", roles: ["super_admin", "manager"] },
  { href: "/admin/maintenance", label: "Maintenance", group: "Fleet" },

  { href: "/admin/customers", label: "Customers", group: "Customers" },
  { href: "/admin/quotes", label: "Quotes", group: "Customers", roles: ["super_admin", "manager", "staff"] },
  { href: "/admin/reviews", label: "Reviews", group: "Customers" },

  { href: "/admin/discounts", label: "Discounts", group: "Insights", roles: ["super_admin", "manager"] },
  { href: "/admin/reports", label: "Reports", group: "Insights", roles: ["super_admin", "manager"] },

  { href: "/admin/staff", label: "Staff", group: "System", roles: ["super_admin"] },
  { href: "/admin/audit-log", label: "Audit log", group: "System", roles: ["super_admin", "manager", "read_only"] },
  { href: "/admin/profile", label: "Profile", group: "System" },
  { href: "/admin/settings", label: "Settings", group: "System", roles: ["super_admin"] },
];

export function Sidebar({ role, pendingReviewsCount = 0 }: { role: Role; pendingReviewsCount?: number }) {
  const pathname = usePathname();
  const visibleItems = items.filter((item) => !item.roles || item.roles.includes(role));
  const groups = Array.from(new Set(visibleItems.map((i) => i.group)));

  function isActive(item: Item): boolean {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(item.href + "/");
  }

  return (
    <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-gradient-to-b from-[#0B3048] via-[#0C3C57] to-[#0E5468] text-white shadow-[4px_0_24px_-8px_rgba(11,48,72,0.35)] md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-white/10 px-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
          <FernMark className="h-5 w-5 text-[#B9F12F]" />
        </span>
        <span className="font-display text-lg font-extrabold tracking-tight text-white">
          Rentzi
        </span>
        <span className="ml-auto rounded-full bg-[#B9F12F] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0B3048]">
          Admin
        </span>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Admin">
        {groups.map((group) => {
          const groupItems = visibleItems.filter((i) => i.group === group);
          return (
            <div key={group}>
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/45">
                {group}
              </p>
              <ul className="space-y-1">
                {groupItems.map((item) => {
                  const active = isActive(item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-all duration-150 ${
                          active
                            ? "bg-[#B9F12F] font-bold text-[#0B3048] shadow-[0_6px_18px_-6px_rgba(185,241,47,0.65)]"
                            : "font-medium text-white/80 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {item.href === "/admin/bookings" ? (
                          <BookingsBadge label={item.label} active={active} />
                        ) : item.href === "/admin/bookings/unallocated" ? (
                          <UnallocatedBadge label={item.label} active={active} />
                        ) : item.href === "/admin/pickups" ? (
                          <ScheduleBadge label={item.label} active={active} />
                        ) : item.href === "/admin/reviews" ? (
                          <>
                            <span>{item.label}</span>
                            {pendingReviewsCount > 0 && (
                              <span
                                className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                                  active
                                    ? "bg-[#0B3048] text-[#B9F12F]"
                                    : "bg-white/15 text-white"
                                }`}
                              >
                                {pendingReviewsCount}
                              </span>
                            )}
                          </>
                        ) : (
                          <span>{item.label}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

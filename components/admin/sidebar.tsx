"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FernMark } from "@/components/brand/fern-mark";
import { InquiriesBadge } from "@/components/admin/inquiries-badge";
import { BookingsBadge } from "@/components/admin/bookings-badge";
import { ScheduleBadge } from "@/components/admin/schedule-badge";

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
  { href: "/admin/categories", label: "Category rates", group: "Fleet", roles: ["super_admin", "manager"] },
  { href: "/admin/extras", label: "Extras", group: "Fleet", roles: ["super_admin", "manager"] },
  { href: "/admin/maintenance", label: "Maintenance", group: "Fleet" },

  { href: "/admin/customers", label: "Customers", group: "Customers" },
  { href: "/admin/inquiries", label: "Inquiries", group: "Customers" },
  { href: "/admin/quotes", label: "Quotes", group: "Customers", roles: ["super_admin", "manager", "staff"] },
  { href: "/admin/reviews", label: "Reviews", group: "Customers" },

  { href: "/admin/discounts", label: "Discounts", group: "Insights", roles: ["super_admin", "manager"] },
  { href: "/admin/reports", label: "Reports", group: "Insights", roles: ["super_admin", "manager"] },

  { href: "/admin/staff", label: "Staff", group: "System", roles: ["super_admin"] },
  { href: "/admin/audit-log", label: "Audit log", group: "System", roles: ["super_admin", "manager", "read_only"] },
  { href: "/admin/profile", label: "Profile", group: "System" },
  { href: "/admin/settings", label: "Settings", group: "System", roles: ["super_admin"] },
];

export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const visibleItems = items.filter((item) => !item.roles || item.roles.includes(role));
  const groups = Array.from(new Set(visibleItems.map((i) => i.group)));

  function isActive(item: Item): boolean {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(item.href + "/");
  }

  return (
    <aside className="hidden w-64 shrink-0 border-r border-fog bg-white md:flex md:flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-fog px-4">
        <FernMark className="h-6 w-6 text-bush" />
        <span className="font-display text-lg font-semibold text-ink">FernDrive</span>
        <span className="ml-auto rounded-full border border-bush/30 bg-bush/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-bush">
          Admin
        </span>
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label="Admin">
        {groups.map((group) => {
          const groupItems = visibleItems.filter((i) => i.group === group);
          return (
            <div key={group}>
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-stone">
                {group}
              </p>
              <ul className="space-y-0.5">
                {groupItems.map((item) => {
                  const active = isActive(item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-rust text-white shadow-2xs"
                            : "text-stone hover:bg-bone hover:text-ink"
                        }`}
                      >
                        {item.href === "/admin/inquiries" ? (
                          <InquiriesBadge label={item.label} />
                        ) : item.href === "/admin/bookings" ? (
                          <BookingsBadge label={item.label} />
                        ) : item.href === "/admin/pickups" ? (
                          <ScheduleBadge label={item.label} active={active} />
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

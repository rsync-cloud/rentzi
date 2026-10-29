"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FernMark } from "@/components/brand/fern-mark";

type Item = { href: string; label: string; exact?: boolean };

const items: Item[] = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/calendar", label: "Calendar" },
  { href: "/admin/bookings", label: "Bookings", exact: true },
  { href: "/admin/bookings/unallocated", label: "Unallocated" },
  { href: "/admin/pickups", label: "Pickups" },
  { href: "/admin/vehicles", label: "Vehicles" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/inquiries", label: "Inquiries" },
  { href: "/admin/staff", label: "Staff" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/audit-log", label: "Audit log" },
  { href: "/admin/profile", label: "Profile" },
  { href: "/admin/settings", label: "Settings" },
];

export function Sidebar() {
  const pathname = usePathname();

  function isActive(item: Item): boolean {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(item.href + "/");
  }

  return (
    <aside className="hidden w-60 shrink-0 border-r border-fog bg-white md:block">
      <div className="flex h-16 items-center gap-2 border-b border-fog px-4">
        <FernMark className="h-6 w-6 text-bush" />
        <span className="font-display text-lg font-semibold">FernDrive</span>
        <span className="ml-auto rounded-sm border border-fog px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-stone">
          Admin
        </span>
      </div>
      <nav className="p-3" aria-label="Admin">
        <ul className="space-y-1">
          {items.map((item) => {
            const active = isActive(item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`block rounded-sm px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-bone text-ink"
                      : "text-stone hover:bg-bone hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

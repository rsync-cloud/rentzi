"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/(customer)/account/actions";

const items = [
  { href: "/account", label: "Overview", exact: true },
  { href: "/account/bookings", label: "Bookings" },
  { href: "/account/documents", label: "Documents" },
  { href: "/account/profile", label: "Profile" },
  { href: "/account/sessions", label: "Sessions" },
  { href: "/account/data", label: "Data & privacy" },
];

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Account">
      <ul className="space-y-1">
        {items.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`block rounded-sm px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-bone font-medium text-ink"
                    : "text-stone hover:bg-bone hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <form action={signOutAction} className="mt-6 border-t border-fog pt-4">
        <button
          type="submit"
          className="w-full text-left text-xs font-medium text-stone hover:text-ink"
        >
          Sign out
        </button>
      </form>
    </nav>
  );
}

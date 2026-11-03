"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme/theme-toggle";

type NavItem = { href: string; label: string };

export function MobileNav({
  navItems,
  isSignedIn,
  phone,
  telHref,
}: {
  navItems: NavItem[];
  isSignedIn: boolean;
  phone: string | null;
  telHref: string | null;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Body scroll lock + Escape key
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = original;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
        className="flex h-9 w-9 items-center justify-center rounded-sm border border-fog text-stone transition-colors hover:border-stone hover:text-ink md:hidden"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
          />
        </svg>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed right-0 top-0 z-50 flex h-dvh w-[85vw] max-w-sm flex-col border-l border-fog bg-bone shadow-xl md:hidden"
          >
            <div className="flex h-16 items-center justify-between border-b border-fog px-4">
              <span className="font-display text-lg font-semibold text-ink">Menu</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-sm border border-fog text-stone hover:border-stone hover:text-ink"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-4" aria-label="Mobile primary">
              <ul className="space-y-1">
                {navItems.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="block rounded-sm px-3 py-3 text-base font-medium text-ink hover:bg-fog/40"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-6 space-y-2 border-t border-fog pt-4">
                {isSignedIn ? (
                  <Link
                    href="/account"
                    className="block rounded-sm border border-ink px-4 py-3 text-center text-sm font-medium text-ink hover:bg-ink hover:text-bone"
                  >
                    My account
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    className="block rounded-sm border border-ink px-4 py-3 text-center text-sm font-medium text-ink hover:bg-ink hover:text-bone"
                  >
                    Sign in
                  </Link>
                )}
                {phone && telHref && (
                  <a
                    href={telHref}
                    className="block rounded-sm border border-fog px-4 py-3 text-center text-sm font-medium text-stone hover:border-stone hover:text-ink"
                  >
                    Call {phone}
                  </a>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-fog pt-4">
                <span className="text-xs font-medium text-stone">Theme</span>
                <ThemeToggle />
              </div>
            </nav>
          </div>
        </>
      )}
    </>
  );
}

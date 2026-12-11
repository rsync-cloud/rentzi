"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { FernMark } from "@/components/brand/fern-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";

type NavItem = { href: string; label: string };

export function MobileNav({
  navItems,
  isSignedIn,
  isStaff = false,
  phone,
  telHref,
}: {
  navItems: NavItem[];
  isSignedIn: boolean;
  isStaff?: boolean;
  phone: string | null;
  telHref: string | null;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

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
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-fog bg-white text-ink transition-colors hover:border-stone md:hidden"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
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

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/45 backdrop-blur-2xs md:hidden"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              id="mobile-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              initial={reduceMotion ? false : { x: "100%" }}
              animate={{ x: 0 }}
              exit={reduceMotion ? undefined : { x: "100%" }}
              transition={{ duration: 0.26, ease: [0.2, 0.7, 0.2, 1] }}
              className="fixed right-0 top-0 z-50 flex h-dvh w-[85vw] max-w-sm flex-col border-l border-fog bg-bone shadow-2xl md:hidden"
            >
              <div className="flex h-[68px] items-center justify-between border-b border-fog px-4">
                <div className="flex items-center gap-2">
                  <FernMark className="h-5 w-5 text-bush" />
                  <span className="font-display text-lg font-semibold text-ink">Rentzi</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-fog bg-white text-stone hover:border-stone hover:text-ink"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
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
                  {navItems.map((item) => {
                    const isActive =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={`flex items-center justify-between rounded-xl px-3.5 py-3 text-base font-semibold transition-colors ${
                            isActive
                              ? "bg-bush text-bone"
                              : "text-ink hover:bg-white"
                          }`}
                        >
                          <span>{item.label}</span>
                          {isActive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-bone" aria-hidden="true" />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-6 space-y-2.5 border-t border-fog pt-5">
                  <Link
                    href="/booking/new"
                    className="block rounded-xl bg-rust px-4 py-3 text-center text-sm font-semibold text-white shadow-xs hover:bg-rust-dark"
                  >
                    Book now
                  </Link>

                  {isStaff ? (
                    <Link
                      href="/admin"
                      className="block rounded-xl border border-bush bg-white px-4 py-3 text-center text-sm font-semibold text-bush hover:bg-bush hover:text-bone"
                    >
                      Admin portal
                    </Link>
                  ) : isSignedIn ? (
                    <Link
                      href="/account"
                      className="block rounded-xl border border-ink bg-white px-4 py-3 text-center text-sm font-semibold text-ink hover:bg-ink hover:text-bone"
                    >
                      My account
                    </Link>
                  ) : (
                    <Link
                      href="/login"
                      className="block rounded-xl border border-ink bg-white px-4 py-3 text-center text-sm font-semibold text-ink hover:bg-ink hover:text-bone"
                    >
                      Sign in
                    </Link>
                  )}

                  {phone && telHref && (
                    <a
                      href={telHref}
                      className="flex items-center justify-center gap-2 rounded-xl border border-fog bg-white px-4 py-3 text-sm font-medium text-ink hover:border-stone"
                    >
                      <span aria-hidden="true">📞</span>
                      <span>Call {phone}</span>
                    </a>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-between rounded-xl border border-fog bg-white px-3.5 py-3">
                  <span className="text-xs font-semibold text-stone">Appearance</span>
                  <ThemeToggle />
                </div>
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

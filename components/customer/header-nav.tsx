"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useScroll, useReducedMotion } from "framer-motion";

export type NavItem = {
  href: string;
  label: string;
  children?: readonly { href: string; label: string }[];
};

export function HeaderNav({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setOpenDropdown(null);
  }, [pathname]);

  useEffect(() => {
    if (!openDropdown) return;
    function onPointerDown(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenDropdown(null);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openDropdown]);

  return (
    <nav
      ref={navRef}
      className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] p-1 lg:flex"
      aria-label="Primary"
    >
      {items.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        if (item.children && item.children.length > 0) {
          const isOpen = openDropdown === item.href;
          return (
            <div key={item.href} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={() => setOpenDropdown(isOpen ? null : item.href)}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors duration-200 ${
                  isActive
                    ? "text-[#0F1217]"
                    : "text-[#F3F6FA] hover:text-[#46D60C]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={reduceMotion ? undefined : "header-active-pill"}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#46D60C]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className={`relative z-10 h-3.5 w-3.5 transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
                </svg>
              </button>

              {isOpen && (
                <div
                  role="menu"
                  aria-label={`${item.label} branches`}
                  className="absolute left-0 top-full z-50 mt-2.5 w-52 overflow-hidden rounded-2xl border border-white/15 bg-[#0F1217] p-1.5 shadow-2xl"
                >
                  {item.children.map((sub) => {
                    const subActive = pathname === sub.href;
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        role="menuitem"
                        onClick={() => setOpenDropdown(null)}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold transition-colors ${
                          subActive
                            ? "bg-[#46D60C] text-[#0F1217]"
                            : "text-[#F3F6FA] hover:bg-white/10 hover:text-[#46D60C]"
                        }`}
                      >
                        <span>{sub.label}</span>
                        <span aria-hidden="true">&rarr;</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors duration-200 ${
              isActive ? "text-[#0F1217]" : "text-[#F3F6FA] hover:text-[#46D60C]"
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={reduceMotion ? undefined : "header-active-pill"}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[#46D60C]"
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function HeaderScrollProgress() {
  const { scrollYProgress } = useScroll();
  const reduceMotion = useReducedMotion();

  if (reduceMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX: scrollYProgress, transformOrigin: "0% 50%" }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#46D60C]"
    />
  );
}

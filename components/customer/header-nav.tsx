"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useScroll, useReducedMotion } from "framer-motion";

export type NavItem = { href: string; label: string };

export function HeaderNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  return (
    <nav
      className="hidden items-center gap-1 rounded-full border border-fog/80 bg-white/70 p-1 shadow-2xs md:flex"
      aria-label="Primary"
    >
      {items.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 lg:text-sm ${
              isActive ? "text-ink" : "text-stone hover:text-ink"
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={reduceMotion ? undefined : "header-active-pill"}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-bone shadow-2xs ring-1 ring-fog"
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
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-rust/80"
    />
  );
}

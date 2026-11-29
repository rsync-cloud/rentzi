"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import type { HeroSpotlightItem } from "@/lib/data";
import { formatNZD } from "@/lib/format";

export function HeroShowcase({ items }: { items: HeroSpotlightItem[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (items.length <= 1 || paused || reduceMotion) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [items.length, paused, reduceMotion]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-fog bg-white p-8 shadow-md">
        <p className="eyebrow text-bush">DIRECT NZ FLEET</p>
        <h2 className="mt-2 text-2xl text-ink">Ready when you land.</h2>
        <p className="mt-3 text-sm leading-relaxed text-stone">
          Pick up in Auckland or Hamilton with transparent all-inclusive pricing,
          three clear cover tiers, and zero surprise counter add-ons.
        </p>
      </div>
    );
  }

  const current = items[index] ?? items[0];
  const car = current.vehicle;
  const href = `/fleet/${car.category.slug}/${car.slug}`;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="rounded-2xl border border-fog bg-white p-3 shadow-lg"
    >
      <Link
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative block overflow-hidden rounded-xl bg-fog/40"
      >
        <div className="relative aspect-[16/11] w-full overflow-hidden">
          <AnimatePresence initial={false} mode="sync">
            <motion.div
              key={`${current.badge}-${car.id}`}
              initial={reduceMotion ? false : { opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 h-full w-full"
            >
              {car.photos[0] ? (
                <Image
                  src={car.photos[0]}
                  alt={`${car.make} ${car.model}`}
                  fill
                  priority
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover transition-transform duration-500 ease-[cubic-bezier(.2,.7,.2,1)] motion-safe:group-hover:scale-[1.04]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-stone">
                  Photo coming soon
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />

          <div className="absolute left-3.5 top-3.5 z-10 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider shadow-xs transition-colors duration-300 ${
                current.badge === "Highest rated"
                  ? "bg-rust text-white"
                  : "bg-bush text-bone"
              }`}
            >
              {current.badge}
              {current.badge === "Highest rated" && current.avgRating
                ? ` - ${current.avgRating.toFixed(1)}★`
                : ""}
            </span>
            <span className="rounded-full bg-bone/95 px-2.5 py-1 text-[11px] font-semibold text-ink">
              {car.category.name}
            </span>
          </div>

          <div className="absolute inset-x-3.5 bottom-3.5 z-10 flex items-end justify-between gap-3 text-white">
            <div>
              <p className="text-xs text-white/85">
                {car.location?.name ?? "New Zealand"} - {car.seats} seats - {car.transmission}
              </p>
              <p className="font-display text-xl font-semibold leading-tight">
                {car.make} {car.model}
              </p>
            </div>
            <div className="shrink-0 rounded-xl bg-white/95 px-3 py-1.5 text-right text-ink backdrop-blur-xs">
              <p className="price-mono text-sm font-semibold text-rust">
                {formatNZD(car.dailyRate)}
              </p>
              <p className="text-[10px] text-stone">per day</p>
            </div>
          </div>
        </div>
      </Link>

      {/* Interactive Pills Switcher */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5">
          {items.map((item, i) => {
            const active = i === index;
            return (
              <button
                key={item.badge}
                type="button"
                onClick={() => setIndex(i)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-200 ${
                  active
                    ? "bg-ink text-bone"
                    : "bg-bone text-stone hover:text-ink"
                }`}
              >
                {item.badge}
              </button>
            );
          })}
        </div>

        <Link
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-rust hover:underline"
        >
          <span>Inspect vehicle</span>
        </Link>
      </div>
    </div>
  );
}

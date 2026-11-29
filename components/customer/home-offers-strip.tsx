"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import type { ActiveOffer } from "@/lib/discounts";

const KIND_LABEL: Record<ActiveOffer["kind"], string> = {
  EarlyBird: "Early bird",
  LastMinute: "Last minute",
  Length: "Multi-day",
};

function description(offer: ActiveOffer): string {
  if (offer.kind === "EarlyBird") return `Book ${offer.threshold} in advance`;
  if (offer.kind === "LastMinute") return `Book ${offer.threshold}`;
  return `Rent ${offer.threshold} or longer`;
}

function savings(offer: ActiveOffer): string {
  if (offer.type === "Percent") return `${offer.value}% OFF`;
  return `$${(offer.value / 100).toFixed(0)} OFF`;
}

export function HomeOffersStrip({ offers }: { offers: ActiveOffer[] }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (offers.length <= 1 || paused || reduceMotion) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % offers.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [offers.length, paused, reduceMotion]);

  const current = offers[activeIdx] ?? offers[0];

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="flex flex-col gap-3 rounded-2xl border border-fog bg-white px-4 py-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between md:px-5"
    >
      {/* Left: Pulsing tag + animated active deal */}
      <div className="flex min-w-0 items-center gap-3">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rust/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rust">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rust opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-rust" />
          </span>
          Auto-applied deals
        </span>

        <div className="min-w-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.kind}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
              className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
            >
              <span className="price-mono rounded-md bg-bush px-2 py-0.5 text-xs font-semibold text-bone">
                {savings(current)}
              </span>
              <span className="font-semibold text-ink">{KIND_LABEL[current.kind]}</span>
              <span className="text-stone">- {description(current)}</span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Right: Interactive pill selector */}
      <div className="flex shrink-0 items-center gap-1.5">
        {offers.map((offer, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={offer.kind}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                active
                  ? "bg-ink text-bone"
                  : "bg-bone text-stone hover:text-ink"
              }`}
            >
              {KIND_LABEL[offer.kind]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

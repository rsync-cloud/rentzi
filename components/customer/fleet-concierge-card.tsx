"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

const REQUEST_PRESETS = [
  {
    id: "people-mover",
    label: "7-8 Seat People Mover",
    tag: "Family & Group",
    headline: "Toyota Hiace, Kia Carnival, or Odyssey - configured for full luggage & cabin comfort.",
    turnaround: "2-4 hrs",
    branches: "Auckland & Hamilton",
    query: "7-8 Seat People Mover",
  },
  {
    id: "ute",
    label: "4WD Double-Cab Ute",
    tag: "Trade & Touring",
    headline: "Ford Ranger or Toyota Hilux 4WD with tow-bar and canopy options on request.",
    turnaround: "Same day",
    branches: "Auckland & Hamilton",
    query: "4WD Double-Cab Ute",
  },
  {
    id: "ev",
    label: "Long-Range EV",
    tag: "Zero Emission",
    headline: "Tesla Model Y, BYD Atto 3, or Polestar 2 with NZ public charging guide included.",
    turnaround: "2-4 hrs",
    branches: "Auckland & Hamilton",
    query: "Long-Range EV",
  },
  {
    id: "luxury",
    label: "Executive & Luxury",
    tag: "Chauffeur & VIP",
    headline: "European touring sedans and flagship SUVs prepared to showroom standard.",
    turnaround: "Within 24 hrs",
    branches: "Auckland & Hamilton",
    query: "Executive Luxury Vehicle",
  },
  {
    id: "long-term",
    label: "30+ Day Corporate",
    tag: "Custom Rate",
    headline: "Dedicated monthly fleet allocation with scheduled servicing and flexible swap terms.",
    turnaround: "Within 2 hrs",
    branches: "North Island Wide",
    query: "Long-Term 30+ Day Rental",
  },
] as const;

export function FleetConciergeCard() {
  const [selectedId, setSelectedId] = useState<string>(REQUEST_PRESETS[0].id);
  const reduceMotion = useReducedMotion();
  const active =
    REQUEST_PRESETS.find((p) => p.id === selectedId) ?? REQUEST_PRESETS[0];

  const inquireHref = `/inquire?${new URLSearchParams({
    vehicle: active.query,
    source: "fleet-concierge",
  }).toString()}`;

  return (
    <section
      aria-labelledby="fleet-concierge-heading"
      className="relative mt-20 overflow-hidden rounded-3xl border border-bush/20 bg-bush text-bone shadow-xl"
    >
      {/* Subtle architectural radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-rust/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-bone/10 blur-3xl"
      />

      <div className="relative grid gap-8 p-7 md:p-11 lg:grid-cols-12 lg:items-center lg:gap-10">
        {/* Left: Editorial Pitch + Interactive Preset Selector */}
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-bone/20 bg-bone/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-bone">
            <span className="h-1.5 w-1.5 rounded-full bg-rust" aria-hidden="true" />
            <span>Sourcing Concierge</span>
          </div>

          <h2
            id="fleet-concierge-heading"
            className="mt-4 font-display text-3xl font-semibold tracking-tight text-bone sm:text-4xl"
          >
            Need a specific model not listed above?
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone/80 sm:text-base">
            Select a vehicle class below to preview sourcing availability across our
            Auckland and Hamilton partner network.
          </p>

          {/* Interactive Pill Selector */}
          <div
            role="tablist"
            aria-label="Vehicle request categories"
            className="mt-6 flex flex-wrap gap-2"
          >
            {REQUEST_PRESETS.map((preset) => {
              const isSelected = preset.id === active.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(preset.id)}
                  className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                    isSelected
                      ? "bg-bone text-bush shadow-sm"
                      : "border border-bone/20 bg-bone/5 text-bone/85 hover:border-bone/45 hover:bg-bone/10 hover:text-bone"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Dynamic Live Spec Preview Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-bone/15 bg-black/20 p-6 backdrop-blur-md">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.2, 0.7, 0.2, 1] }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-rust/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                    {active.tag}
                  </span>
                  <span className="price-mono text-xs text-bone/75">
                    Callback: <strong className="text-bone">{active.turnaround}</strong>
                  </span>
                </div>

                <h3 className="mt-4 font-display text-xl font-semibold text-bone">
                  {active.label}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-bone/80">
                  {active.headline}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-bone/15 pt-4 text-xs text-bone/75">
                  <span>Pickup hubs</span>
                  <span className="font-semibold text-bone">{active.branches}</span>
                </div>

                <div className="mt-5">
                  <Link
                    href={inquireHref}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-rust-dark"
                  >
                    <span>Request {active.label}</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { ActiveOffer, LengthTier } from "@/lib/discounts";

const KIND_LABEL: Record<ActiveOffer["kind"], string> = {
  EarlyBird: "Early bird",
  LastMinute: "Last minute",
  Length: "Multi-day",
};

function description(offer: ActiveOffer, activeTier?: LengthTier): string {
  if (offer.kind === "EarlyBird") return `Book ${offer.threshold} in advance`;
  if (offer.kind === "LastMinute") return `Book ${offer.threshold}`;
  if (activeTier) return `Rent ${activeTier.minDays}+ days or longer`;
  return `Rent ${offer.threshold} or longer`;
}

function savings(type: "Fixed" | "Percent", value: number): string {
  if (type === "Percent") return `${value}% OFF`;
  return `$${(value / 100).toFixed(0)} OFF`;
}

export function HomeOffersStrip({ offers }: { offers: ActiveOffer[] }) {
  const [tierIdx, setTierIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const lengthOffer = offers.find((o) => o.kind === "Length");
  const lengthTiers = lengthOffer?.tiers ?? [];

  useEffect(() => {
    if (lengthTiers.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setTierIdx((prev) => (prev + 1) % lengthTiers.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [lengthTiers.length, paused]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="flex flex-col gap-3 rounded-2xl border border-fog bg-bone/70 px-4 py-3.5 shadow-2xs md:px-5"
    >
      <div className="flex items-center">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-bush px-3 py-1 text-xs font-semibold text-bone">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-bone opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-bone" />
          </span>
          Auto-applied deals
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {offers.map((offer) => {
          const activeTier =
            offer.kind === "Length" && lengthTiers.length > 0
              ? lengthTiers[tierIdx % lengthTiers.length]
              : undefined;
          const badgeText = activeTier
            ? savings(activeTier.type, activeTier.value)
            : savings(offer.type, offer.value);

          return (
            <div
              key={offer.kind}
              className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
            >
              <span className="price-mono rounded-md bg-bush px-2 py-0.5 text-xs font-semibold text-bone">
                {badgeText}
              </span>
              <span className="font-semibold text-ink">{KIND_LABEL[offer.kind]}</span>
              <span className="text-stone">- {description(offer, activeTier)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

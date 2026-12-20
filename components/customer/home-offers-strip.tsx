"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ActiveOffer, LengthTier } from "@/lib/discounts";

const KIND_LABEL: Record<string, string> = {
  Length: "LENGTH DISCOUNT",
  EarlyBird: "EARLY-BIRD",
  LastMinute: "LAST-MINUTE",
};

function formatSavings(type: "Fixed" | "Percent", value: number): string {
  if (type === "Percent") return `${value}%`;
  return `$${(value / 100).toFixed(0)}`;
}

function CalendarIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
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

  if (offers.length === 0) return null;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="home-glass-card overflow-hidden rounded-2xl divide-y divide-[#0B3048]/10 dark:divide-white/10"
    >
      {offers.map((offer) => {
        const activeTier: LengthTier | undefined =
          offer.kind === "Length" && lengthTiers.length > 0
            ? lengthTiers[tierIdx % lengthTiers.length]
            : undefined;

        const saveText = activeTier
          ? formatSavings(activeTier.type, activeTier.value)
          : formatSavings(offer.type, offer.value);

        const pillLabel = (offer.title ?? KIND_LABEL[offer.kind] ?? offer.kind).toUpperCase();

        return (
          <div
            key={offer.kind}
            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs sm:text-sm"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-[#0B3048] dark:text-[#F2F0EA]">
              <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#0B3048] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B9F12F]">
                {pillLabel}
              </span>

              {offer.dateLabel && (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#B9F12F] px-3 py-1 text-[11px] font-bold text-[#0B3048]">
                  {offer.showCalendarIcon && <CalendarIcon />}
                  <span>{offer.dateLabel}</span>
                </span>
              )}

              {offer.scope && (
                <span className="inline-flex shrink-0 items-center rounded-full border border-[#0B3048]/20 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0B3048]">
                  {offer.scope === "pickup"
                    ? "Pick-up only"
                    : offer.scope === "return"
                      ? "Return only"
                      : "Pick-up & return"}
                </span>
              )}

              {offer.kind === "Length" && (
                <span>
                  Hire for{" "}
                  <strong className="font-bold">
                    {activeTier ? `${activeTier.minDays}+ days` : offer.threshold}
                  </strong>{" "}
                  and save <strong className="font-bold">{saveText}</strong> automatically
                </span>
              )}

              {offer.kind === "EarlyBird" && (
                <span>
                  Book <strong className="font-bold">{offer.threshold}</strong> and save{" "}
                  <strong className="font-bold">{saveText}</strong> - no promo code needed.
                </span>
              )}

              {offer.kind === "LastMinute" && (
                <span>
                  Book <strong className="font-bold">{offer.threshold}</strong> and save{" "}
                  <strong className="font-bold">{saveText}</strong> automatically.
                </span>
              )}

              {offer.kind !== "Length" &&
                offer.kind !== "EarlyBird" &&
                offer.kind !== "LastMinute" && (
                  <span>
                    <strong className="font-bold">{saveText} off</strong>{" "}
                    {offer.label.replace(/^[^ ]+s+offs+/i, "")}.
                  </span>
                )}
            </div>

            <Link
              href="/fleet"
              className="shrink-0 text-xs font-bold text-[#0B3048] hover:underline dark:text-[#B9F12F]"
            >
              Check Live Rates &rarr;
            </Link>
          </div>
        );
      })}
    </div>
  );
}

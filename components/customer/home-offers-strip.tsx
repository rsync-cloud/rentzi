"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ActiveOffer, LengthTier } from "@/lib/discounts";

const KIND_LABEL: Record<string, string> = {
  Length: "LENGTH DISCOUNT",
  EarlyBird: "EARLY-BIRD",
  LastMinute: "LAST-MINUTE",
  HolidaySpecial: "HOLIDAY SPECIAL",
  MidweekSpecial: "MIDWEEK SPECIAL",
};

function formatSavings(type: "Fixed" | "Percent", value: number): string {
  if (type === "Percent") return `${value}%`;
  return `$${(value / 100).toFixed(0)}`;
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

        const pillLabel = KIND_LABEL[offer.kind] ?? String(offer.kind).toUpperCase();

        const extraBadge =
          (offer as { dateLabel?: string }).dateLabel ??
          ((offer.kind as string) === "HolidaySpecial"
            ? "23 - 31 Dec"
            : (offer.kind as string) === "MidweekSpecial"
              ? "Mon - Thu"
              : null);

        return (
          <div
            key={offer.kind}
            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs sm:text-sm"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-[#0B3048] dark:text-[#F2F0EA]">
              <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#0B3048] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B9F12F]">
                {pillLabel}
              </span>

              {extraBadge && (
                <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#B9F12F] px-3 py-1 text-[11px] font-bold text-[#0B3048]">
                  {extraBadge}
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

              {(offer.kind as string) === "HolidaySpecial" && (
                <span>
                  <strong className="font-bold">{saveText} off</strong> all bookings made between{" "}
                  <strong className="font-bold">23 and 31 December</strong>.
                </span>
              )}

              {(offer.kind as string) === "MidweekSpecial" && (
                <span>
                  <strong className="font-bold">{saveText} off</strong> trips that pick up and
                  return Monday to Thursday.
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

"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { InsuranceTier } from "@prisma/client";
import { updateInsurance } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

export function InsuranceForm({
  bookingId, tiers, initial, days, hideContinueButton = false,
}: {
  bookingId: string; tiers: InsuranceTier[]; initial: string | null; days: number;
  hideContinueButton?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(initial ?? tiers[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();

  // Legacy-draft self-heal: if a booking was created before the popular-tier
  // default existed, insuranceTierId is null. The form defaults visually to
  // tiers[0] (now Full Cover after DESC sort), but the saved price still
  // reflects no cover. Save the popular tier once on mount so price and UI
  // stay in sync. New drafts skip this (backend sets tier on creation).
  useEffect(() => {
    if (!initial && tiers.length > 0) {
      const defaultTier = tiers.find((t) => t.popular) ?? tiers[0];
      if (defaultTier) {
        setSaving(true);
        updateInsurance(bookingId, defaultTier.id).then((res) => {
          setSaving(false);
          if (res.ok) router.refresh();
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pick(id: string) {
    setSelected(id);
    setError(null);
    setSaving(true);
    const res = await updateInsurance(bookingId, id);
    setSaving(false);
    if (!res.ok) { setError(res.error); return; }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <ul className="grid gap-4 md:grid-cols-3">
        {tiers.map((t) => {
          const active = selected === t.id;
          return (
            <li key={t.id} className="flex">
              <button
                type="button"
                onClick={() => pick(t.id)}
                disabled={saving}
                aria-pressed={active}
                className={`flex h-full w-full flex-col rounded-2xl border-2 p-5 text-left transition-all ${
                  active
                    ? "border-rust bg-bone/90 shadow-md ring-2 ring-rust/15"
                    : "border-fog bg-white shadow-2xs hover:border-stone/70 hover:shadow-sm"
                } disabled:opacity-60`}
              >
                <div className="flex min-h-[20px] items-center justify-between gap-2">
                  {t.popular ? (
                    <span className="eyebrow text-rust">MOST CHOSEN</span>
                  ) : (
                    <span />
                  )}
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      active
                        ? "border-rust bg-rust text-white"
                        : "border-stone/40 bg-white"
                    }`}
                    aria-hidden="true"
                  >
                    {active && (
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-3 w-3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 8.5l3 3 6-6.5" />
                      </svg>
                    )}
                  </span>
                </div>
                <p className="mt-1.5 font-display text-lg font-semibold text-ink">{t.name}</p>
                <p className="mt-2 price-mono text-xl font-semibold text-ink">
                  {formatNZD(t.pricePerDay)}<span className="text-xs font-normal text-stone">/day</span>
                </p>
                <p className="mt-1 text-xs text-stone">
                  Total {formatNZD(t.pricePerDay * days)} for {days} day{days === 1 ? "" : "s"}
                </p>
                <div className="mt-3 space-y-0.5 border-t border-fog/80 pt-3 text-xs text-stone">
                  <p>Excess {formatNZD(t.excess)}</p>
                  <p>Bond {formatNZD(t.bond)}</p>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-stone">
                  {t.inclusions.map((i) => <li key={i}>· {i}</li>)}
                </ul>
              </button>
            </li>
          );
        })}
      </ul>
      {!hideContinueButton && (
        <div className="flex items-center gap-3">
          <button onClick={() => {
            if (!selected) { setError("Choose a tier to continue."); return; }
            setError(null);
            startTransition(async () => {
              const res = await updateInsurance(bookingId, selected);
              if (!res.ok) { setError(res.error); return; }
              router.push(`/booking/${bookingId}/details`);
            });
          }} disabled={pending || saving} className="rounded-full bg-rust px-6 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Saving..." : "Save and continue"}
          </button>
        </div>
      )}
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

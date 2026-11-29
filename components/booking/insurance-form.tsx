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
  // tiers[0] (now Simply Better after DESC sort), but the saved price still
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
      <ul className="grid gap-3 md:grid-cols-3">
        {tiers.map((t) => {
          const active = selected === t.id;
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => pick(t.id)}
                disabled={saving}
                className={`w-full rounded-sm border-2 p-4 text-left transition-colors ${active ? "border-rust bg-bone" : "border-fog hover:border-stone"} disabled:opacity-60`}
              >
                {t.popular && <p className="eyebrow text-rust">MOST CHOSEN</p>}
                <p className="mt-1 font-display text-lg text-ink">{t.name}</p>
                <p className="mt-2 price-mono text-xl text-ink">
                  {formatNZD(t.pricePerDay)}<span className="text-xs text-stone">/day</span>
                </p>
                <p className="mt-1 text-xs text-stone">
                  Total {formatNZD(t.pricePerDay * days)} for {days} day{days === 1 ? "" : "s"}
                </p>
                <p className="mt-2 text-xs text-stone">Excess {formatNZD(t.excess)}</p>
                <p className="text-xs text-stone">Bond {formatNZD(t.bond)}</p>
                <ul className="mt-3 space-y-0.5 text-xs text-stone">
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
          }} disabled={pending || saving} className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Saving..." : "Save and continue"}
          </button>
        </div>
      )}
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

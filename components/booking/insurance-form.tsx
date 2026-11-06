"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { InsuranceTier } from "@prisma/client";
import { updateInsurance } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

export function InsuranceForm({
  bookingId, tiers, initial, days,
}: {
  bookingId: string; tiers: InsuranceTier[]; initial: string | null; days: number;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(initial ?? tiers[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();

  async function pick(id: string) {
    setSelected(id);
    setError(null);
    setSaving(true);
    const res = await updateInsurance(bookingId, id);
    setSaving(false);
    if (!res.ok) { setError(res.error); return; }
    router.refresh();
  }

  function saveAndContinue() {
    if (!selected) { setError("Choose a tier to continue."); return; }
    setError(null);
    startTransition(async () => {
      // Re-save defensively to guarantee the price matches the selection,
      // even if the previous save was racing the user's click.
      const res = await updateInsurance(bookingId, selected);
      if (!res.ok) { setError(res.error); return; }
      router.push(`/booking/${bookingId}/details`);
    });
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
      <div className="flex items-center gap-3">
        <button onClick={saveAndContinue} disabled={pending || saving} className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
          {pending ? "Saving..." : "Save and continue"}
        </button>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveLengthDiscountAction } from "@/app/(admin)/admin/(shell)/settings/discount-actions";

type Tier = { minDays: number; type: "Fixed" | "Percent"; value: number };

function tierValueForForm(t: Tier): number {
  return t.type === "Fixed" ? t.value / 100 : t.value;
}

export function LengthDiscountForm({
  initial,
}: {
  initial: { active: boolean; tiers: Tier[] };
}) {
  const router = useRouter();
  const [snapshot] = useState(initial);
  const [active, setActive] = useState(initial.active);
  const [tiers, setTiers] = useState<Tier[]>(initial.tiers);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const isDirty =
    active !== snapshot.active ||
    tiers.length !== snapshot.tiers.length ||
    tiers.some((t, i) => {
      const s = [...snapshot.tiers].sort((a, b) => a.minDays - b.minDays)[i];
      if (!s) return true;
      return t.minDays !== s.minDays || t.type !== s.type || t.value !== s.value;
    });

  function updateTier(i: number, patch: Partial<Tier>) {
    setTiers((ts) => ts.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  }

  function addTier() {
    const last = tiers[tiers.length - 1];
    setTiers([...tiers, { minDays: last ? last.minDays + 7 : 4, type: "Percent", value: 5 }]);
  }

  function removeTier(i: number) {
    setTiers(tiers.filter((_, idx) => idx !== i));
  }

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await saveLengthDiscountAction({ active, tiers });
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.refresh();
    });
  }

  const sorted = [...tiers].sort((a, b) => a.minDays - b.minDays);

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow">LENGTH DISCOUNT</p>
        <p className="text-xs text-stone">
          Longer rentals get a discount. The highest qualifying tier applies.
          Capped at 30% is typical - beware of values above 50% affecting margins.
        </p>

        <label className="flex items-center gap-3 text-sm text-ink">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
          <span className="font-medium">Enabled</span>
        </label>

        <div className={`space-y-2 ${active ? "" : "pointer-events-none opacity-50"}`}>
          {tiers.map((t, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto_1fr_auto] items-end gap-2 rounded-sm border border-fog/60 p-2">
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-wide text-stone">Min days</label>
                <input type="number" min={1} value={t.minDays}
                  onChange={(e) => updateTier(i, { minDays: parseInt(e.target.value, 10) || 1 })}
                  className="w-full rounded-sm border border-fog bg-bone px-2 py-1 text-sm price-mono" />
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-wide text-stone">Type</label>
                <select value={t.type} onChange={(e) => updateTier(i, { type: e.target.value as "Fixed" | "Percent" })}
                  className="rounded-sm border border-fog bg-bone px-2 py-1 text-sm">
                  <option value="Percent">%</option>
                  <option value="Fixed">$</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-wide text-stone">
                  {t.type === "Percent" ? "Value (%)" : "Value (NZD)"}
                </label>
                <input type="number" min={0}
                  step={t.type === "Percent" ? "0.1" : "0.01"}
                  value={tierValueForForm(t)}
                  onChange={(e) => {
                    const raw = parseFloat(e.target.value) || 0;
                    updateTier(i, { value: t.type === "Percent" ? raw : Math.round(raw * 100) });
                  }}
                  className="w-full rounded-sm border border-fog bg-bone px-2 py-1 text-sm price-mono" />
              </div>
              <button type="button" onClick={() => removeTier(i)} disabled={tiers.length === 1}
                className="rounded-sm border border-error/40 px-2 py-1 text-xs text-error hover:bg-error hover:text-white disabled:opacity-30">×</button>
            </div>
          ))}
          <button type="button" onClick={addTier} className="text-xs font-medium text-rust hover:underline">+ Add tier</button>
        </div>

        {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

        <p className="text-xs text-stone">
          {!isDirty ? "No changes to save" : "Unsaved changes"}
        </p>

        <button type="submit" disabled={pending || !isDirty}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40">
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50">
        <h2 className="text-lg text-ink">Confirm length discount change</h2>
        {active ? (
          <ul className="mt-2 space-y-1 text-sm">
            {sorted.map((t) => (
              <li key={t.minDays} className="flex justify-between">
                <span className="text-stone">{t.minDays}+ days</span>
                <span className="price-mono text-ink">{t.type === "Percent" ? `${t.value}%` : `$${(t.value / 100).toFixed(2)}`}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-stone">Length discount will be <strong className="text-ink">disabled</strong>.</p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => dialogRef.current?.close()} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">Cancel</button>
          <button onClick={commit} disabled={pending} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Saving…" : "Yes, save"}
          </button>
        </div>
      </dialog>
    </>
  );
}

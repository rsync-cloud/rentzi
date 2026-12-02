"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveLengthDiscountAction } from "@/app/(admin)/admin/(shell)/settings/discount-actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

type Tier = { minDays: number; type: "Fixed" | "Percent"; value: number };

const TYPE_OPTIONS: readonly DropdownOption[] = [
  { value: "Percent", label: "Percentage (%)" },
  { value: "Fixed", label: "Fixed NZD ($)" },
];

function tierValueForForm(t: Tier): number {
  return t.type === "Fixed" ? t.value / 100 : t.value;
}

function formatTier(t: Tier): string {
  return t.type === "Percent" ? `${t.value}%` : `$${(t.value / 100).toFixed(2)}`;
}

export function LengthDiscountForm({
  initial,
}: {
  initial: { active: boolean; tiers: Tier[] };
}) {
  const router = useRouter();
  const [snapshot] = useState(() => structuredClone(initial));
  const [active, setActive] = useState(initial.active);
  const [tiers, setTiers] = useState<Tier[]>(() => structuredClone(initial.tiers));
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const sortedCurrent = useMemo(
    () => [...tiers].sort((a, b) => a.minDays - b.minDays),
    [tiers],
  );

  const sortedSnapshot = useMemo(
    () => [...snapshot.tiers].sort((a, b) => a.minDays - b.minDays),
    [snapshot.tiers],
  );

  const changes = useMemo(() => {
    const out: Array<{ label: string; before: string; after: string }> = [];
    if (snapshot.active !== active) {
      out.push({
        label: "Status",
        before: snapshot.active ? "Enabled" : "Disabled",
        after: active ? "Enabled" : "Disabled",
      });
    }
    const maxLen = Math.max(sortedSnapshot.length, sortedCurrent.length);
    for (let i = 0; i < maxLen; i++) {
      const prev = sortedSnapshot[i];
      const curr = sortedCurrent[i];
      const prevStr = prev ? `${prev.minDays}+ days · ${formatTier(prev)}` : "(none)";
      const currStr = curr ? `${curr.minDays}+ days · ${formatTier(curr)}` : "(removed)";
      if (prevStr !== currStr) {
        out.push({
          label: `Tier ${i + 1}`,
          before: prevStr,
          after: currStr,
        });
      }
    }
    return out;
  }, [snapshot.active, active, sortedSnapshot, sortedCurrent]);

  const isDirty = changes.length > 0;

  function updateTier(i: number, patch: Partial<Tier>) {
    setSuccess(false);
    setTiers((ts) => ts.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  }

  function addTier() {
    setSuccess(false);
    const last = tiers[tiers.length - 1];
    setTiers([...tiers, { minDays: last ? last.minDays + 7 : 4, type: "Percent", value: 5 }]);
  }

  function removeTier(i: number) {
    setSuccess(false);
    setTiers(tiers.filter((_, idx) => idx !== i));
  }

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!isDirty) return;
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        const res = await saveLengthDiscountAction({ active, tiers });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save length discount. Please reload and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-2xl border border-fog bg-bone/40 p-5">
        <p className="eyebrow">LENGTH DISCOUNT</p>
        <p className="text-xs text-stone">
          Longer rentals get a discount. The highest qualifying tier applies.
        </p>

        <label className="flex items-center gap-3 rounded-xl border border-fog bg-white px-3.5 py-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => {
              setSuccess(false);
              setActive(e.target.checked);
            }}
            className="h-4 w-4 rounded-sm border border-fog"
          />
          <span className="font-medium">Enabled</span>
        </label>

        <div className={`space-y-3 rounded-xl border border-fog bg-white p-4 ${active ? "" : "pointer-events-none opacity-50"}`}>
          {tiers.map((t, i) => (
            <div
              key={i}
              className="grid grid-cols-1 items-end gap-3 rounded-xl border border-fog bg-bone/40 p-3 sm:grid-cols-[120px_180px_1fr_auto]"
            >
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone">
                  Min days
                </label>
                <input
                  type="number"
                  min={1}
                  value={t.minDays}
                  onChange={(e) =>
                    updateTier(i, { minDays: parseInt(e.target.value, 10) || 1 })
                  }
                  className="w-full rounded-xl border border-fog bg-white px-3 py-2 text-sm text-ink price-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone">
                  Discount type
                </label>
                <CustomDropdown
                  ariaLabel={`Tier ${i + 1} discount type`}
                  value={t.type}
                  options={TYPE_OPTIONS}
                  onChange={(nextType) =>
                    updateTier(i, { type: nextType as "Fixed" | "Percent" })
                  }
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone">
                  {t.type === "Percent" ? "Value (%)" : "Value (NZD)"}
                </label>
                <input
                  type="number"
                  min={0}
                  step={t.type === "Percent" ? "0.1" : "0.01"}
                  value={tierValueForForm(t)}
                  onChange={(e) => {
                    const raw = parseFloat(e.target.value) || 0;
                    updateTier(i, {
                      value: t.type === "Percent" ? raw : Math.round(raw * 100),
                    });
                  }}
                  className="w-full rounded-xl border border-fog bg-white px-3 py-2 text-sm text-ink price-mono"
                />
              </div>

              <button
                type="button"
                onClick={() => removeTier(i)}
                disabled={tiers.length === 1}
                aria-label={`Remove tier ${i + 1}`}
                className="rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-30"
              >
                &times;
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={addTier}
            className="rounded-full border border-fog bg-bone px-3.5 py-1.5 text-xs font-semibold text-rust transition-colors hover:bg-white"
          >
            + Add tier
          </button>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950">
            {error}
          </p>
        )}
        {success && (
          <p className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-950">
            Saved. Changes are live.
          </p>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-fog pt-4">
          <p className="text-xs text-stone">
            {isDirty
              ? `${changes.length} change${changes.length === 1 ? "" : "s"} pending`
              : "No changes to save"}
          </p>
          <button
            type="submit"
            disabled={pending || !isDirty}
            className="rounded-full bg-rust px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>

      <dialog
        ref={dialogRef}
        className="m-auto w-full max-w-lg rounded-2xl border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50"
      >
        <p className="eyebrow text-rust">CONFIRM CHANGES</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">
          Save length discount ({changes.length})?
        </h2>
        <ul className="mt-3 divide-y divide-fog/70 rounded-xl border border-fog bg-bone/50 px-3 text-xs">
          {changes.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-2 py-2">
              <span className="font-medium text-ink">{c.label}</span>
              <span className="price-mono text-stone">
                {c.before} &rarr; <strong className="text-ink">{c.after}</strong>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink hover:bg-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commit}
            disabled={pending}
            className="rounded-full bg-rust px-5 py-2 text-xs font-semibold text-white hover:bg-rust-dark disabled:opacity-60"
          >
            {pending ? "Saving..." : "Yes, apply changes"}
          </button>
        </div>
      </dialog>
    </>
  );
}

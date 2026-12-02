"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { savePolicySettingsAction } from "@/app/(admin)/admin/(shell)/settings/actions";

type Tier = { minHoursBefore: number; refundPercent: number; label: string };

type Initial = {
  tiers: Tier[];
  quoteValidityDays: number;
};

export function PolicySettingsForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [snapshot] = useState<Initial>(() => structuredClone(initial));
  const [tiers, setTiers] = useState<Tier[]>(() => structuredClone(initial.tiers));
  const [quoteValidityDays, setQuoteValidityDays] = useState(initial.quoteValidityDays);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const changes = useMemo(() => {
    const out: Array<{ label: string; before: string; after: string }> = [];
    tiers.forEach((curr, idx) => {
      const prev = snapshot.tiers[idx];
      if (!prev) return;
      if (prev.minHoursBefore !== curr.minHoursBefore) {
        out.push({
          label: `Tier ${idx + 1} min hours`,
          before: `${prev.minHoursBefore}h`,
          after: `${curr.minHoursBefore}h`,
        });
      }
      if (prev.refundPercent !== curr.refundPercent) {
        out.push({
          label: `Tier ${idx + 1} refund`,
          before: `${prev.refundPercent}%`,
          after: `${curr.refundPercent}%`,
        });
      }
    });
    if (snapshot.quoteValidityDays !== quoteValidityDays) {
      out.push({
        label: "Quote validity",
        before: `${snapshot.quoteValidityDays} days`,
        after: `${quoteValidityDays} days`,
      });
    }
    return out;
  }, [snapshot, tiers, quoteValidityDays]);

  const isDirty = changes.length > 0;

  function updateTier(idx: number, patch: Partial<Tier>) {
    setSuccess(false);
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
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
        const res = await savePolicySettingsAction({
          tiers,
          quoteValidityDays,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save policy settings. Please reload and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-6">
        <section className="rounded-2xl border border-fog bg-bone/40 p-5 space-y-4">
          <div>
            <p className="eyebrow">CANCELLATION POLICY</p>
            <p className="mt-1 text-xs text-stone">
              Applied when a customer cancels via their booking page. Tiers must be ordered from highest hours before pickup to lowest.
            </p>
          </div>

          <div className="space-y-2.5">
            {tiers.map((tier, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 items-end gap-3 rounded-xl border border-fog bg-white p-3.5 sm:grid-cols-[120px_1fr_1fr]"
              >
                <div className="sm:pb-2">
                  <span className="rounded-full bg-bone px-2.5 py-1 text-[11px] font-semibold text-ink">
                    Tier {idx + 1}
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone">
                    Min hours before pickup
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={8760}
                    step={1}
                    value={tier.minHoursBefore}
                    onChange={(e) =>
                      updateTier(idx, { minHoursBefore: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full rounded-xl border border-fog bg-bone px-3 py-2 text-sm text-ink price-mono"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-stone">
                    Refund %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={tier.refundPercent}
                    onChange={(e) =>
                      updateTier(idx, { refundPercent: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full rounded-xl border border-fog bg-bone px-3 py-2 text-sm text-ink price-mono"
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-stone">
            Example: 48+ hours before pickup with 100% refund gives a full refund when cancelled at least 2 days ahead.
          </p>
        </section>

        <section className="rounded-2xl border border-fog bg-bone/40 p-5">
          <p className="eyebrow">QUOTE VALIDITY</p>
          <div className="mt-3 max-w-xs">
            <label htmlFor="quoteValidityDays" className="mb-1.5 block text-xs font-semibold text-stone">
              Valid for (days)
            </label>
            <input
              id="quoteValidityDays"
              type="number"
              min={1}
              max={90}
              step={1}
              value={quoteValidityDays}
              onChange={(e) => {
                setSuccess(false);
                setQuoteValidityDays(parseInt(e.target.value, 10) || 7);
              }}
              className="w-full rounded-xl border border-fog bg-white px-3 py-2 text-sm text-ink price-mono"
            />
            <p className="mt-1 text-[11px] text-stone">
              How long an instant quote generated via /quote stays valid. Default: 7 days.
            </p>
          </div>
        </section>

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
            {isDirty ? `${changes.length} policy change${changes.length === 1 ? "" : "s"} pending` : "No changes to save"}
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
          Save policy settings ({changes.length})?
        </h2>
        <ul className="mt-3 max-h-60 divide-y divide-fog/70 overflow-y-auto rounded-xl border border-fog bg-bone/50 px-3 text-xs">
          {changes.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-2 py-2">
              <span className="font-medium text-ink">{c.label}</span>
              <span className="price-mono text-stone">
                {c.before} &rarr; <strong className="text-ink">{c.after}</strong>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-stone">
          Existing bookings are not affected - new cancellations apply the updated tiers immediately.
        </p>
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

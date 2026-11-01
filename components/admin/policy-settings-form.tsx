"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { asciiHyphen } from "@/lib/utils";
import { savePolicySettingsAction } from "@/app/(admin)/admin/(shell)/settings/actions";

type Tier = { minHoursBefore: number; refundPercent: number; label: string };

type Initial = {
  tiers: Tier[];
  quoteValidityDays: number;
};

export function PolicySettingsForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [snapshot] = useState(initial);
  const [tiers, setTiers] = useState<Tier[]>(initial.tiers);
  const [quoteValidityDays, setQuoteValidityDays] = useState(initial.quoteValidityDays);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const isDirty =
    JSON.stringify(tiers) !== JSON.stringify(snapshot.tiers) ||
    quoteValidityDays !== snapshot.quoteValidityDays;

  function updateTier(idx: number, patch: Partial<Tier>) {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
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
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-6">
        <section className="rounded-sm border border-fog bg-white p-6 space-y-4">
          <div>
            <p className="eyebrow">CANCELLATION POLICY</p>
            <p className="mt-1 text-xs text-stone">
              Applied when a customer cancels via their booking page. Managers can override to full refund in admin.
              Tiers must be ordered by hours remaining (highest first).
            </p>
          </div>

          <div className="space-y-3">
            {tiers.map((tier, idx) => (
              <div key={idx} className="grid gap-2 rounded-sm border border-fog bg-bone/40 p-3 sm:grid-cols-[120px_120px]">
                <div>
                  <label className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-stone">
                    Min hours before pickup
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={8760}
                    step={1}
                    value={tier.minHoursBefore}
                    onChange={(e) => updateTier(idx, { minHoursBefore: parseInt(e.target.value, 10) || 0 })}
                    className="w-full rounded-sm border border-fog bg-white px-2 py-1.5 text-sm price-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-stone">
                    Refund %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={tier.refundPercent}
                    onChange={(e) => updateTier(idx, { refundPercent: parseInt(e.target.value, 10) || 0 })}
                    className="w-full rounded-sm border border-fog bg-white px-2 py-1.5 text-sm price-mono"
                  />
                </div>

              </div>
            ))}
          </div>

          <p className="text-[11px] text-stone">
            Example: "48+ hours before pickup" with 100% refund means a customer cancelling 3 days out gets a full refund.
          </p>
        </section>

        <section className="rounded-sm border border-fog bg-white p-6">
          <p className="eyebrow">QUOTE VALIDITY</p>
          <div className="mt-3">
            <label className="mb-1 block text-xs font-medium text-stone">Valid for (days)</label>
            <input
              type="number"
              min={1}
              max={90}
              step={1}
              value={quoteValidityDays}
              onChange={(e) => setQuoteValidityDays(parseInt(e.target.value, 10) || 7)}
              className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
            <p className="mt-1 text-[11px] text-stone">
              How long an instant quote generated via /quote remains valid. After this, the customer must re-quote. Default: 7 days.
            </p>
          </div>
        </section>

        {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

        <p className="text-xs text-stone">{!isDirty ? "No changes to save" : "Unsaved changes"}</p>

        <button
          type="submit"
          disabled={pending || !isDirty}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50">
        <h2 className="text-lg text-ink">Confirm policy changes</h2>
        <ul className="mt-2 space-y-1 text-xs text-stone">
          {tiers.map((t, i) => (
            <li key={i}>
              - {t.minHoursBefore}h+ tier: <span className="price-mono text-ink">{t.refundPercent}%</span> refund
            </li>
          ))}
          <li>- Quotes valid for <span className="price-mono text-ink">{quoteValidityDays} days</span></li>
        </ul>
        <p className="mt-3 text-xs text-stone">
          Existing bookings are not affected - new cancellations use the updated tiers immediately.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => dialogRef.current?.close()} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
            Cancel
          </button>
          <button onClick={commit} disabled={pending} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Saving…" : "Yes, save"}
          </button>
        </div>
      </dialog>
    </>
  );
}

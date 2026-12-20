"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOutOfHoursFeeAction } from "@/app/(admin)/admin/(shell)/settings/actions";

export function OutOfHoursFeeForm({
  initialFeeCents,
}: {
  initialFeeCents: number;
}) {
  const router = useRouter();
  const [fee, setFee] = useState(initialFeeCents / 100);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const isDirty = useMemo(() => fee !== initialFeeCents / 100, [fee, initialFeeCents]);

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
        const res = await saveOutOfHoursFeeAction({ amountCents: Math.round(fee * 100) });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save out-of-hours fee. Please reload and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-5">
        <p className="eyebrow">OUT-OF-HOURS FEE</p>
        <p className="text-xs text-stone">
          Charged once per OOH event (pickup and/or return outside business hours).
        </p>

        <div className="rounded-xl border border-[#0B3048]/15 bg-white p-4">
          <label className="mb-1.5 block text-xs font-semibold text-stone">Fee per event (NZD)</label>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-stone">$</span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={fee}
              onChange={(e) => {
                setSuccess(false);
                setFee(parseFloat(e.target.value) || 0);
              }}
              className="w-36 rounded-xl border border-[#0B3048]/15 bg-white px-3 py-2 text-sm text-ink price-mono"
            />
          </div>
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

        <div className="flex items-center justify-between gap-4 border-t border-[#0B3048]/15 pt-4">
          <p className="text-xs text-stone">
            
          </p>
          <button
            type="submit"
            disabled={pending || !isDirty}
            className="rounded-xl bg-[#B9F12F] px-5 py-2.5 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] transition-colors hover:bg-[#0B3048]-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>

      <dialog
        ref={dialogRef}
        className="m-auto w-full max-w-md rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-xl backdrop:bg-ink/50"
      >
        <p className="eyebrow text-[#0B3048]">CONFIRM CHANGES</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">
          Save out-of-hours fee?
        </h2>
        <div className="mt-3 rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] px-3 py-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-ink">Fee per OOH event</span>
            <span className="price-mono text-stone">
              ${(initialFeeCents / 100).toFixed(2)} &rarr;{" "}
              <strong className="text-ink">${fee.toFixed(2)}</strong>
            </span>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-xl border border-[#0B3048]/15 bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commit}
            disabled={pending}
            className="rounded-xl bg-[#B9F12F] px-5 py-2 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] hover:bg-[#0B3048]-dark disabled:opacity-60"
          >
            {pending ? "Saving..." : "Yes, apply changes"}
          </button>
        </div>
      </dialog>
    </>
  );
}

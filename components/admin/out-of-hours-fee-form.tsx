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
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await saveOutOfHoursFeeAction({ amountCents: Math.round(fee * 100) });
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow">OUT-OF-HOURS FEE</p>
        <p className="text-xs text-stone">
          Charged once per OOH event (pickup and/or return outside business hours).
          If both pickup and return are OOH, the fee applies twice.
        </p>

        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Fee per event (NZD)</label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-stone">$</span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={fee}
              onChange={(e) => setFee(parseFloat(e.target.value) || 0)}
              className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
            />
          </div>
        </div>

        {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

        <button
          type="submit"
          disabled={pending || !isDirty}
          title={!isDirty ? "No changes to save" : undefined}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50">
        <h2 className="text-lg text-ink">Confirm OOH fee change</h2>
        <p className="mt-2 text-sm text-stone">
          Fee will be <span className="price-mono text-ink">${fee.toFixed(2)}</span> per OOH event.
          Applies to all new bookings from now on.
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

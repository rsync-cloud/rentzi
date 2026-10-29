"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveDiscountRuleAction } from "@/app/(admin)/admin/(shell)/settings/discount-actions";

type Kind = "EarlyBird" | "LastMinute";

type Initial = {
  active: boolean;
  discountType: "Fixed" | "Percent";
  value: number; // cents if Fixed
  maxHoursBefore?: number;
  minDaysAhead?: number;
};

export function DiscountSettingsForm({ type, initial }: { type: Kind; initial: Initial }) {
  const router = useRouter();
  const [snapshot] = useState(initial);

  const initialFieldValue =
    initial.discountType === "Fixed" ? initial.value / 100 : initial.value;
  const [active, setActive] = useState(initial.active);
  const [discountType, setDiscountType] = useState<"Fixed" | "Percent">(initial.discountType);
  const [value, setValue] = useState(initialFieldValue);
  const [maxHoursBefore, setMaxHoursBefore] = useState(initial.maxHoursBefore ?? 48);
  const [minDaysAhead, setMinDaysAhead] = useState(initial.minDaysAhead ?? 30);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const snapshotFieldValue =
    snapshot.discountType === "Fixed" ? snapshot.value / 100 : snapshot.value;

  const isDirty =
    active !== snapshot.active ||
    discountType !== snapshot.discountType ||
    value !== snapshotFieldValue ||
    (type === "LastMinute" && maxHoursBefore !== (snapshot.maxHoursBefore ?? 48)) ||
    (type === "EarlyBird" && minDaysAhead !== (snapshot.minDaysAhead ?? 30));

  const label = type === "LastMinute" ? "Last-minute discount" : "Early-bird discount";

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
      const finalValue = discountType === "Fixed" ? Math.round(value * 100) : value;
      const res = await saveDiscountRuleAction({
        type,
        active,
        discountType,
        value: finalValue,
        ...(type === "LastMinute" ? { maxHoursBefore } : { minDaysAhead }),
      });
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow">{label.toUpperCase()}</p>

        <label className="flex items-center gap-3 text-sm text-ink">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
          <span className="font-medium">Enabled</span>
        </label>

        <div className={`space-y-3 ${active ? "" : "pointer-events-none opacity-50"}`}>
          <div>
            <span className="mb-1 block text-xs font-medium text-stone">Type</span>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" checked={discountType === "Percent"} onChange={() => setDiscountType("Percent")} />
                Percentage
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" checked={discountType === "Fixed"} onChange={() => setDiscountType("Fixed")} />
                Fixed NZD
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone">
              {discountType === "Percent" ? "Discount (%)" : "Discount (NZD)"}
            </label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-stone">{discountType === "Percent" ? "%" : "$"}</span>
              <input
                type="number"
                min={0}
                max={discountType === "Percent" ? 100 : undefined}
                step={discountType === "Percent" ? "0.1" : "0.01"}
                value={value}
                onChange={(e) => setValue(parseFloat(e.target.value) || 0)}
                className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
              />
            </div>
          </div>

          {type === "LastMinute" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-stone">Applies within (hours before pickup)</label>
              <input
                type="number"
                min={1}
                max={240}
                value={maxHoursBefore}
                onChange={(e) => setMaxHoursBefore(parseInt(e.target.value, 10) || 48)}
                className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
              />
            </div>
          )}

          {type === "EarlyBird" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-stone">Booked at least (days ahead)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={minDaysAhead}
                onChange={(e) => setMinDaysAhead(parseInt(e.target.value, 10) || 30)}
                className="w-32 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
              />
            </div>
          )}
        </div>

        {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

        <p className="text-xs text-stone">
          {!isDirty ? "No changes to save" : "Unsaved changes"}
        </p>

        <button
          type="submit"
          disabled={pending || !isDirty}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50">
        <h2 className="text-lg text-ink">Confirm {label.toLowerCase()} change</h2>
        <p className="mt-2 text-sm text-stone">
          {active
            ? <>Discount: <strong className="text-ink">{discountType === "Percent" ? `${value}%` : `$${value.toFixed(2)}`}</strong> {type === "LastMinute" ? `for bookings within ${maxHoursBefore}h` : `for bookings ≥${minDaysAhead} days ahead`}.</>
            : <>The {label.toLowerCase()} will be <strong className="text-ink">disabled</strong>.</>}
        </p>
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

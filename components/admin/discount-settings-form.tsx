"use client";

import { useMemo, useRef, useState, useTransition } from "react";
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

function formatDiscountValue(discountType: "Fixed" | "Percent", rawValue: number, fromCents = false): string {
  if (discountType === "Percent") return `${rawValue}%`;
  const dollars = fromCents ? rawValue / 100 : rawValue;
  return `$${dollars.toFixed(2)}`;
}

export function DiscountSettingsForm({ type, initial }: { type: Kind; initial: Initial }) {
  const router = useRouter();
  const [snapshot] = useState<Initial>(() => structuredClone(initial));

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

  const changes = useMemo(() => {
    const out: Array<{ label: string; before: string; after: string }> = [];
    if (snapshot.active !== active) {
      out.push({
        label: "Status",
        before: snapshot.active ? "Enabled" : "Disabled",
        after: active ? "Enabled" : "Disabled",
      });
    }
    if (snapshot.discountType !== discountType) {
      out.push({
        label: "Discount type",
        before: snapshot.discountType === "Percent" ? "Percentage" : "Fixed NZD",
        after: discountType === "Percent" ? "Percentage" : "Fixed NZD",
      });
    }
    const prevFormatted = formatDiscountValue(snapshot.discountType, snapshot.value, true);
    const nextFormatted = formatDiscountValue(discountType, value, false);
    if (prevFormatted !== nextFormatted) {
      out.push({
        label: "Discount amount",
        before: prevFormatted,
        after: nextFormatted,
      });
    }
    if (type === "LastMinute") {
      const prevH = snapshot.maxHoursBefore ?? 48;
      if (prevH !== maxHoursBefore) {
        out.push({
          label: "Window before pickup",
          before: `${prevH}h`,
          after: `${maxHoursBefore}h`,
        });
      }
    }
    if (type === "EarlyBird") {
      const prevD = snapshot.minDaysAhead ?? 30;
      if (prevD !== minDaysAhead) {
        out.push({
          label: "Advance booking window",
          before: `${prevD} days`,
          after: `${minDaysAhead} days`,
        });
      }
    }
    return out;
  }, [snapshot, active, discountType, value, type, maxHoursBefore, minDaysAhead]);

  const isDirty = changes.length > 0;
  const label = type === "LastMinute" ? "Last-minute discount" : "Early-bird discount";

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
        const finalValue = discountType === "Fixed" ? Math.round(value * 100) : value;
        const res = await saveDiscountRuleAction({
          type,
          active,
          discountType,
          value: finalValue,
          ...(type === "LastMinute" ? { maxHoursBefore } : { minDaysAhead }),
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save discount rule. Please reload and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-4 rounded-2xl border border-fog bg-bone/40 p-5">
        <p className="eyebrow">{label.toUpperCase()}</p>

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
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-stone">Type</span>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="radio"
                  checked={discountType === "Percent"}
                  onChange={() => {
                    setSuccess(false);
                    setDiscountType("Percent");
                  }}
                />
                Percentage
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="radio"
                  checked={discountType === "Fixed"}
                  onChange={() => {
                    setSuccess(false);
                    setDiscountType("Fixed");
                  }}
                />
                Fixed NZD
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone">
              {discountType === "Percent" ? "Discount (%)" : "Discount (NZD)"}
            </label>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-stone">
                {discountType === "Percent" ? "%" : "$"}
              </span>
              <input
                type="number"
                min={0}
                max={discountType === "Percent" ? 100 : undefined}
                step={discountType === "Percent" ? "0.1" : "0.01"}
                value={value}
                onChange={(e) => {
                  setSuccess(false);
                  setValue(parseFloat(e.target.value) || 0);
                }}
                className="w-36 rounded-xl border border-fog bg-bone px-3 py-2 text-sm text-ink price-mono"
              />
            </div>
          </div>

          {type === "LastMinute" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone">
                Applies within (hours before pickup)
              </label>
              <input
                type="number"
                min={1}
                max={240}
                value={maxHoursBefore}
                onChange={(e) => {
                  setSuccess(false);
                  setMaxHoursBefore(parseInt(e.target.value, 10) || 48);
                }}
                className="w-36 rounded-xl border border-fog bg-bone px-3 py-2 text-sm text-ink price-mono"
              />
            </div>
          )}

          {type === "EarlyBird" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone">
                Booked at least (days ahead)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={minDaysAhead}
                onChange={(e) => {
                  setSuccess(false);
                  setMinDaysAhead(parseInt(e.target.value, 10) || 30);
                }}
                className="w-36 rounded-xl border border-fog bg-bone px-3 py-2 text-sm text-ink price-mono"
              />
            </div>
          )}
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
          Save {label.toLowerCase()} ({changes.length})?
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

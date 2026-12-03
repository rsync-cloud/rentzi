"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCategoryRateAction } from "@/app/(admin)/admin/(shell)/categories/actions";

export function CategoryRateEditor({
  categoryId,
  categoryName,
  currentRateCents,
}: {
  categoryId: string;
  categoryName: string;
  currentRateCents: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rateDollars, setRateDollars] = useState((currentRateCents / 100).toFixed(2));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    const cents = Math.round(parseFloat(rateDollars) * 100);
    if (!Number.isFinite(cents) || cents <= 0 || cents > 1_000_000) {
      setError("Enter a valid rate between $0.01 and $10,000.00");
      return;
    }
    startTransition(async () => {
      const res = await updateCategoryRateAction({
        categoryId,
        dailyRateCents: cents,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Edit rate for ${categoryName}`}
        className="rounded-full border border-fog bg-bone px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
      >
        Edit rate
      </button>
    );
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <div className="inline-flex items-center gap-1.5">
        <span className="text-xs font-semibold text-stone">$</span>
        <input
          type="number"
          min={0.01}
          max={10000}
          step={0.01}
          value={rateDollars}
          onChange={(e) => {
            setRateDollars(e.target.value);
            setError(null);
          }}
          disabled={pending}
          aria-label={`Daily rate in NZD for ${categoryName}`}
          className="w-24 rounded-xl border border-fog bg-bone/70 px-2.5 py-1.5 text-right text-xs font-semibold text-ink price-mono transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          autoFocus
        />
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="rounded-full bg-rust px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
            setRateDollars((currentRateCents / 100).toFixed(2));
          }}
          disabled={pending}
          className="rounded-full border border-fog bg-bone px-3 py-1.5 text-xs font-semibold text-stone transition-colors hover:border-stone hover:text-ink disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-800">
          {error}
        </p>
      )}
    </div>
  );
}

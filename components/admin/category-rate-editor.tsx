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
        className="text-xs font-medium text-rust hover:underline"
      >
        Edit rate
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-stone">$</span>
      <input
        type="number"
        min={0.01}
        max={10000}
        step={0.01}
        value={rateDollars}
        onChange={(e) => setRateDollars(e.target.value)}
        disabled={pending}
        className="w-24 rounded-sm border border-fog bg-bone px-2 py-1 text-right text-xs price-mono"
        autoFocus
      />
      <button
        type="button"
        onClick={save}
        disabled={pending}
        className="rounded-sm bg-rust px-2 py-1 text-xs font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "..." : "Save"}
      </button>
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          setError(null);
          setRateDollars((currentRateCents / 100).toFixed(2));
        }}
        disabled={pending}
        className="rounded-sm border border-fog px-2 py-1 text-xs text-stone hover:border-stone hover:text-ink disabled:opacity-60"
      >
        Cancel
      </button>
      {error && (
        <p className="absolute mt-8 text-[11px] text-error">{error}</p>
      )}
    </div>
  );
}

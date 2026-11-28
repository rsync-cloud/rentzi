"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { acceptTermsAndProceed } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

declare global {
  interface Window {
    __paymentInProgress?: boolean;
  }
}

type CancellationTier = {
  minHoursBefore: number;
  refundPercent: number;
  label: string;
};

// Build a compact customer-facing summary from the saved tiers.
// Example: [48/100, 24/50, 0/0] -> "100% back ≥48h, 50% back 24-48h"
// Skips 0% tiers (the "under X hours" case is implied by the previous range).
function formatCancellationSummary(tiers: CancellationTier[]): string {
  const sorted = [...tiers].sort((a, b) => b.minHoursBefore - a.minHoursBefore);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i];
    if (t.refundPercent === 0) continue;
    if (i === 0) {
      parts.push(`${t.refundPercent}% back ≥${t.minHoursBefore}h`);
    } else {
      const prevMax = sorted[i - 1].minHoursBefore;
      if (t.minHoursBefore === 0) {
        parts.push(`${t.refundPercent}% back under ${prevMax}h`);
      } else {
        parts.push(`${t.refundPercent}% back ${t.minHoursBefore}-${prevMax}h`);
      }
    }
  }
  if (parts.length === 0) return "see full policy for details";
  return parts.join(", ");
}

export function ReviewForm({
  bookingId,
  total,
  breakdown,
  initialNotes,
  cancellationTiers,
}: {
  bookingId: string;
  total: number;
  breakdown: { label: string; amount: number }[];
  initialNotes: string;
  cancellationTiers: CancellationTier[];
}) {
  const router = useRouter();
  const [terms, setTerms] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [notes, setNotes] = useState(initialNotes);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const cancelSummary = formatCancellationSummary(cancellationTiers);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!terms || !cancel) {
      setError("Please accept both the rental terms and cancellation policy.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await acceptTermsAndProceed(bookingId, {
        acceptTerms: terms,
        acceptCancellation: cancel,
        notes: notes.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      // We are now ON /payment (merged page). Refresh re-runs the server
      // component so the page switches from "review" state to "payment"
      // state without a URL change.
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow">PRICE BREAKDOWN</p>
        <ul className="mt-3 space-y-1 text-sm">
          {breakdown.map((row, idx) => (
            <li key={`${row.label}-${idx}`} className="flex justify-between">
              <span className="text-stone">{row.label}</span>
              <span className={`price-mono ${row.amount < 0 ? "text-success" : "text-ink"}`}>
                {row.amount < 0 ? "-" : ""}{formatNZD(Math.abs(row.amount))}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-baseline justify-between border-t border-fog pt-3">
          <span className="text-sm text-stone">Total (GST inclusive)</span>
          <span className="price-mono text-xl text-ink">{formatNZD(total)}</span>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Anything else we should know? <span className="text-stone/60">(optional)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="E.g. travelling with a child, need a specific pickup time, etc."
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
        <p className="mt-1 text-[11px] text-stone">{notes.length}/500 characters</p>
      </div>

      <label className="flex items-start gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={terms}
          onChange={(e) => setTerms(e.target.checked)}
          className="mt-1 h-4 w-4"
        />
        <span>
          I accept the{" "}
          <Link href="/terms" target="_blank" className="text-rust hover:underline">
            rental terms
          </Link>
          .
        </span>
      </label>

      <label className="flex items-start gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={cancel}
          onChange={(e) => setCancel(e.target.checked)}
          className="mt-1 h-4 w-4"
        />
        <span>
          I accept the{" "}
          <Link href="/cancellation-policy" target="_blank" className="text-rust hover:underline">
            cancellation policy
          </Link>{" "}
          ({cancelSummary}).
        </span>
      </label>

      {error && <p className="text-xs text-error">{error}</p>}

      <button
        type="submit"
        disabled={pending || !terms || !cancel}
        className="w-full rounded-sm bg-rust px-5 py-3 text-base font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving..." : "Accept and continue to payment"}
      </button>
    </form>
  );
}

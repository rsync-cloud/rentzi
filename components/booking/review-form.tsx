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

export function ReviewForm({
  bookingId,
  total,
  breakdown,
  initialNotes,
}: {
  bookingId: string;
  total: number;
  breakdown: { label: string; amount: number }[];
  initialNotes: string;
}) {
  const router = useRouter();
  const [terms, setTerms] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [notes, setNotes] = useState(initialNotes);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
      router.push(`/booking/${bookingId}/payment`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="rounded-sm border border-fog bg-white p-6">
        <p className="eyebrow">PRICE BREAKDOWN</p>
        <ul className="mt-3 space-y-1 text-sm">
          {breakdown.map((row) => (
            <li key={row.label} className="flex justify-between">
              <span className="text-stone">{row.label}</span>
              <span className={`price-mono ${row.amount < 0 ? "text-success" : "text-ink"}`}>
                {row.amount < 0 ? "−" : ""}{formatNZD(Math.abs(row.amount))}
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
          (100% back ≥48h, 50% back 24–48h).
        </span>
      </label>

      {error && <p className="text-xs text-error">{error}</p>}

      <button
        type="submit"
        disabled={pending || !terms || !cancel}
        className="w-full rounded-sm bg-rust px-5 py-3 text-base font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : "Accept and continue to payment"}
      </button>
    </form>
  );
}

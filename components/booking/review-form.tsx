"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { acceptTermsAndProceed } from "@/app/(customer)/booking/actions";
import { ReserveButton } from "@/components/booking/reserve-button";
import { formatNZD } from "@/lib/format";

type CancellationTier = {
  minHoursBefore: number;
  refundPercent: number;
  label: string;
};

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
  depositPercent = 0,
  initialNotes,
  cancellationTiers,
  alreadyAccepted = false,
}: {
  bookingId: string;
  total: number;
  breakdown?: { label: string; amount: number }[];
  depositPercent?: number;
  initialNotes: string;
  cancellationTiers: CancellationTier[];
  alreadyAccepted?: boolean;
}) {
  const router = useRouter();
  const [terms, setTerms] = useState(alreadyAccepted);
  const [cancel, setCancel] = useState(alreadyAccepted);
  const [acceptedSaved, setAcceptedSaved] = useState(alreadyAccepted);
  const [notes, setNotes] = useState(initialNotes);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const cancelSummary = formatCancellationSummary(cancellationTiers);
  const bothChecked = terms && cancel;

  const depositAvailable = depositPercent > 0 && depositPercent < 100;
  const depositAmount = depositAvailable
    ? Math.round((total * depositPercent) / 100)
    : 0;

  function persistAcceptance(nextTerms: boolean, nextCancel: boolean, nextNotes = notes) {
    if (!nextTerms || !nextCancel) {
      setAcceptedSaved(false);
      return;
    }
    startTransition(async () => {
      const res = await acceptTermsAndProceed(bookingId, {
        acceptTerms: true,
        acceptCancellation: true,
        notes: nextNotes.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error);
        setAcceptedSaved(false);
        return;
      }
      setAcceptedSaved(true);
      router.refresh();
    });
  }

  async function handleSelectPaymentMode(mode: "full" | "deposit") {
    setError(null);
    if (acceptedSaved) {
      router.push(`/booking/${bookingId}/payment?mode=${mode}`);
      return;
    }
    const res = await acceptTermsAndProceed(bookingId, {
      acceptTerms: true,
      acceptCancellation: true,
      notes: notes.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setAcceptedSaved(true);
    router.push(`/booking/${bookingId}/payment?mode=${mode}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Anything else we should know? <span className="text-stone/60">(optional)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (bothChecked) persistAcceptance(terms, cancel, notes);
          }}
          rows={3}
          maxLength={500}
          placeholder="E.g. flight number (NZ123), travelling with a child, need a specific pickup time, etc."
          className="w-full rounded-xl border border-fog bg-bone px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
        <p className="mt-1 text-[11px] text-stone">{notes.length}/500 characters</p>
      </div>

      <div className="space-y-3 rounded-2xl border border-fog bg-bone/50 p-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={terms}
            onChange={(e) => {
              const next = e.target.checked;
              setTerms(next);
              if (error) setError(null);
              persistAcceptance(next, cancel);
            }}
            className="mt-1 h-4 w-4 accent-rust"
          />
          <span>
            I accept the{" "}
            <Link href="/terms" target="_blank" className="font-semibold text-rust hover:underline">
              rental terms
            </Link>
            .
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={cancel}
            onChange={(e) => {
              const next = e.target.checked;
              setCancel(next);
              if (error) setError(null);
              persistAcceptance(terms, next);
            }}
            className="mt-1 h-4 w-4 accent-rust"
          />
          <span>
            I accept the{" "}
            <Link href="/cancellation-policy" target="_blank" className="font-semibold text-rust hover:underline">
              cancellation policy
            </Link>{" "}
            ({cancelSummary}).
          </span>
        </label>
      </div>

      {error && (
        <p className="rounded-xl border border-rust/30 bg-rust/10 px-3.5 py-2.5 text-xs font-medium text-rust-dark">
          {error}
        </p>
      )}

      {bothChecked ? (
        <div className="space-y-3.5 border-t border-fog pt-5">
          <div className="flex items-center justify-between">
            <p className="eyebrow text-bush">CHOOSE PAYMENT OPTION</p>
            {pending && (
              <span className="text-[11px] font-medium text-stone">Saving acceptance...</span>
            )}
          </div>

          <div className="rounded-2xl border-2 border-rust/30 bg-white p-4 shadow-2xs transition-all hover:border-rust hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink">Pay full now</p>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-900">
                    Recommended &middot; Instant confirmation
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone">
                  Card or Afterpay charged today with zero balance remaining at pickup.
                </p>
              </div>
              <p className="price-mono shrink-0 text-base font-bold text-ink">
                {formatNZD(total)}
              </p>
            </div>
            <div className="mt-3.5">
              <button
                type="button"
                disabled={pending}
                onClick={() => handleSelectPaymentMode("full")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60 sm:w-auto"
              >
                <span>Pay {formatNZD(total)} in full</span>
                <span aria-hidden="true">&rarr;</span>
              </button>
            </div>
          </div>

          {depositAvailable && (
            <div className="rounded-2xl border border-fog bg-white p-4 shadow-2xs transition-all hover:border-bush hover:shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink">
                      Pay {depositPercent}% deposit now
                    </p>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900">
                      Split payment
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone">
                    Lock in your vehicle today; remaining {formatNZD(total - depositAmount)} due at pickup.
                  </p>
                </div>
                <p className="price-mono shrink-0 text-base font-bold text-ink">
                  {formatNZD(depositAmount)}
                </p>
              </div>
              <div className="mt-3.5">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => handleSelectPaymentMode("deposit")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-bush bg-bush/10 px-5 py-2.5 text-xs font-semibold text-bush transition-colors hover:bg-bush hover:text-white disabled:opacity-60 sm:w-auto"
                >
                  <span>Pay {formatNZD(depositAmount)} deposit</span>
                  <span aria-hidden="true">&rarr;</span>
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-fog bg-bone/60 p-4 transition-all hover:border-stone/60 hover:bg-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink">Reserve &mdash; pay later</p>
                  <span className="rounded-full border border-fog bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone">
                    $0.00 due today
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone">
                  Place a temporary category hold now; pay online via link before expiry to confirm.
                </p>
              </div>
              <p className="price-mono shrink-0 text-sm font-semibold text-stone">
                {formatNZD(0)}
              </p>
            </div>
            <div className="mt-3.5">
              {acceptedSaved ? (
                <ReserveButton bookingId={bookingId} notes={notes} />
              ) : (
                <span className="inline-block rounded-full bg-fog px-4 py-2 text-xs font-semibold text-stone">
                  Confirming terms...
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-fog bg-bone/60 px-4 py-3 text-xs text-stone">
          Accept the Terms and Policy to book the vehicle.
        </p>
      )}
    </div>
  );
}

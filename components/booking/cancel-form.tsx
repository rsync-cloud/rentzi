"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelBooking } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function CancelForm({
  bookingId,
  refundAmount,
}: {
  bookingId: string;
  refundAmount: number;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function openDialog(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDialogOpen(true);
  }

  function doCancel() {
    setError(null);
    startTransition(async () => {
      const res = await cancelBooking(bookingId, reason.trim());
      if (!res.ok) {
        setError(res.error);
        setDialogOpen(false);
        return;
      }
      setDialogOpen(false);
      router.refresh();
      router.push(`/booking/${bookingId}/cancel`);
    });
  }

  const ctaLabel =
    refundAmount > 0
      ? `Cancel booking & refund ${formatNZD(refundAmount)}`
      : "Confirm booking cancellation";

  return (
    <>
      <form onSubmit={openDialog} className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="cancel-reason" className="text-xs font-semibold text-ink">
              Reason for cancelling <span className="font-normal text-stone">(optional)</span>
            </label>
            <span className="text-[11px] text-stone">{reason.length}/300</span>
          </div>
          <textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={300}
            placeholder="Let us know why your plans changed — helps us improve."
            className="w-full rounded-2xl border border-fog bg-bone/70 px-4 py-3 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>

        {error && (
          <p className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
            {error}
          </p>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-600 px-6 py-3 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rose-700 disabled:opacity-60 sm:w-auto"
          >
            <span>{pending ? "Cancelling booking..." : ctaLabel}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={dialogOpen}
        title="Cancel this booking?"
        message={
          refundAmount > 0
            ? `We will cancel your reservation and refund ${formatNZD(refundAmount)} to your original payment method. This action cannot be undone.`
            : "We will cancel this reservation immediately. No refund applies under the current cancellation window, and this action cannot be undone."
        }
        confirmLabel={ctaLabel}
        cancelLabel="Keep booking"
        onConfirm={doCancel}
        onCancel={() => setDialogOpen(false)}
        pending={pending}
      />
    </>
  );
}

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

  return (
    <>
      <form onSubmit={openDialog} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">
            Reason (optional)
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="Helps us improve - no reason is required."
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </div>

        {error && (
          <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="rounded-sm border border-error bg-error/5 px-5 py-2.5 text-sm font-medium text-error hover:bg-error hover:text-white disabled:opacity-60"
        >
          {pending ? "Cancelling..." : `Cancel booking and refund ${formatNZD(refundAmount)}`}
        </button>
      </form>

      <ConfirmDialog
        open={dialogOpen}
        title="Cancel this booking?"
        message={`We'll refund ${formatNZD(refundAmount)} to your original payment method. This cannot be undone.`}
        confirmLabel={`Cancel booking and refund ${formatNZD(refundAmount)}`}
        cancelLabel="Keep booking"
        onConfirm={doCancel}
        onCancel={() => setDialogOpen(false)}
        pending={pending}
      />
    </>
  );
}

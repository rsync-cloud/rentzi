"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reserveBooking } from "@/app/(customer)/booking/actions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function ReserveButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openDialog() {
    setError(null);
    setDialogOpen(true);
  }

  function doReserve() {
    setError(null);
    startTransition(async () => {
      const res = await reserveBooking(bookingId);
      if (!res.ok) {
        setError(res.error);
        setDialogOpen(false);
        return;
      }
      router.push(`/booking/${bookingId}/confirmation`);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        disabled={pending}
        className="w-full rounded-sm bg-bush px-5 py-3 text-base font-medium text-bone transition-colors hover:bg-bush/90 disabled:opacity-60"
      >
        {pending ? "Reserving..." : "Reserve now - pay later"}
      </button>
      <p className="mt-2 text-center text-xs text-stone">
        We&apos;ll hold the vehicle and call you within 24 hours to confirm.
      </p>
      {error && (
        <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={dialogOpen}
        title="Reserve without paying now?"
        message="We'll hold this vehicle for you and call within 24 hours to confirm availability and take payment. You can still pay online any time before the hold expires."
        confirmLabel="Reserve"
        cancelLabel="Cancel"
        onConfirm={doReserve}
        onCancel={() => setDialogOpen(false)}
        pending={pending}
      />
    </>
  );
}

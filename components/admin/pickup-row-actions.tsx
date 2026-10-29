"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkInBooking, checkOutBooking, markNoShow } from "@/app/(admin)/admin/(shell)/pickups/actions";

export function PickupRowActions({
  bookingId,
  status,
  mode,
  canWrite,
}: {
  bookingId: string;
  status: string;
  mode: "pickup" | "return";
  canWrite: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [noShowOpen, setNoShowOpen] = useState(false);
  const [reason, setReason] = useState("");

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) { setError(res.error); return; }
      router.refresh();
    });
  }

  if (!canWrite) return <span className="text-xs text-stone">Read-only</span>;

  return (
    <div>
      <div className="flex gap-2">
        {mode === "pickup" && status === "Confirmed" && (
          <>
            <button
              onClick={() => run(() => checkInBooking(bookingId))}
              disabled={pending}
              className="rounded-sm bg-success px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              Check in
            </button>
            <button
              onClick={() => setNoShowOpen(true)}
              disabled={pending}
              className="rounded-sm border border-error px-3 py-1.5 text-xs font-medium text-error hover:bg-error hover:text-white disabled:opacity-60"
            >
              No-show
            </button>
          </>
        )}
        {mode === "return" && status === "Hired" && (
          <button
            onClick={() => run(() => checkOutBooking(bookingId))}
            disabled={pending}
            className="rounded-sm bg-rust px-3 py-1.5 text-xs font-medium text-white hover:bg-rust-dark disabled:opacity-60"
          >
            Check out
          </button>
        )}
        {((mode === "pickup" && status !== "Confirmed") || (mode === "return" && status !== "Hired")) && (
          <span className="text-xs text-stone">-</span>
        )}
      </div>
      {error && <p className="mt-1 text-[10px] text-error">{error}</p>}

      {noShowOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-sm rounded-sm border border-fog bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-semibold text-ink">Mark no-show?</h3>
            <p className="mt-1 text-xs text-stone">Booking will be cancelled. No refund will be issued automatically.</p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (optional)"
              rows={2}
              className="mt-3 w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setNoShowOpen(false)} disabled={pending} className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60">
                Cancel
              </button>
              <button
                onClick={() => {
                  setNoShowOpen(false);
                  run(() => markNoShow(bookingId, reason));
                }}
                disabled={pending}
                className="rounded-sm bg-error px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

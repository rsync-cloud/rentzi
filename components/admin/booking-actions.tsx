"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markBookingHired,
  markBookingReturned,
  markBookingClosed,
  cancelBookingAdmin,
  refundBooking,
} from "@/app/(admin)/admin/(shell)/bookings/actions";
import { formatNZD } from "@/lib/format";

type Role = "super_admin" | "manager" | "staff" | "read_only";

export function BookingActions({
  bookingId,
  status,
  paidAmount,
  refundableAmount,
  role,
}: {
  bookingId: string;
  status: string;
  paidAmount: number;
  refundableAmount: number;
  role: Role;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [refundOpen, setRefundOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refundAmountStr, setRefundAmountStr] = useState((refundableAmount / 100).toFixed(2));
  const [refundReason, setRefundReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelRefundFull, setCancelRefundFull] = useState(true);

  // Permission gates
  const canWrite = role === "super_admin" || role === "manager" || role === "staff";
  const canManagePayments = role === "super_admin" || role === "manager";

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) { setError(res.error); return; }
      after?.();
      router.refresh();
    });
  }

  function onRefundSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cents = Math.round(parseFloat(refundAmountStr) * 100);
    if (!Number.isFinite(cents) || cents <= 0) {
      setError("Enter a valid refund amount.");
      return;
    }
    run(
      () => refundBooking(bookingId, cents, refundReason.trim()),
      () => { setRefundOpen(false); setRefundReason(""); },
    );
  }

  function onCancelSubmit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => cancelBookingAdmin(bookingId, cancelReason.trim(), cancelRefundFull),
      () => { setCancelOpen(false); setCancelReason(""); },
    );
  }

  const canCancel = canManagePayments && status !== "Cancelled" && status !== "Closed";
  const showMarkHired = canWrite && status === "Confirmed";
  const showMarkReturned = canWrite && status === "Hired";
  const showClose = canWrite && status === "Returned";
  const showRefund = canManagePayments && refundableAmount > 0;

  const anyAction = showMarkHired || showMarkReturned || showClose || showRefund || canCancel;

  // Read-only users see a small note instead of an empty actions panel.
  if (!anyAction) {
    return (
      <div className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-2">ACTIONS</p>
        <p className="text-sm text-stone">
          {role === "read_only"
            ? "You have read-only access. Ask a manager to change this booking."
            : "No actions available for this booking in its current state."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow mb-3">ACTIONS</p>

      <div className="flex flex-wrap gap-2">
        {showMarkHired && (
          <button
            onClick={() => run(() => markBookingHired(bookingId))}
            disabled={pending}
            className="rounded-sm bg-success px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            Mark hired (check-in)
          </button>
        )}
        {showMarkReturned && (
          <button
            onClick={() => run(() => markBookingReturned(bookingId))}
            disabled={pending}
            className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
          >
            Mark returned (check-out)
          </button>
        )}
        {showClose && (
          <button
            onClick={() => run(() => markBookingClosed(bookingId))}
            disabled={pending}
            className="rounded-sm bg-bush px-4 py-2 text-sm font-medium text-bone hover:bg-bush-dark disabled:opacity-60"
          >
            Close booking
          </button>
        )}
        {showRefund && (
          <button
            onClick={() => setRefundOpen(true)}
            disabled={pending}
            className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
          >
            Issue refund
          </button>
        )}
        {canCancel && (
          <button
            onClick={() => setCancelOpen(true)}
            disabled={pending}
            className="rounded-sm border border-error px-4 py-2 text-sm font-medium text-error hover:bg-error hover:text-white disabled:opacity-60"
          >
            Cancel booking
          </button>
        )}
      </div>

      {paidAmount > 0 && (
        <p className="mt-3 text-xs text-stone">
          Paid {formatNZD(paidAmount)} - refundable {formatNZD(refundableAmount)}
        </p>
      )}

      {error && <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}

      {refundOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <form onSubmit={onRefundSubmit} className="w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-semibold text-ink">Issue refund</h2>
            <p className="mt-1 text-xs text-stone">Max refundable: {formatNZD(refundableAmount)}</p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone">Amount (NZD)</label>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  max={refundableAmount / 100}
                  value={refundAmountStr}
                  onChange={(e) => setRefundAmountStr(e.target.value)}
                  className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone">Reason (internal)</label>
                <textarea
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  rows={2}
                  className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
                  placeholder="e.g. Goodwill gesture"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setRefundOpen(false)} disabled={pending} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60">
                Cancel
              </button>
              <button type="submit" disabled={pending} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
                {pending ? "Issuing..." : "Issue refund"}
              </button>
            </div>
          </form>
        </div>
      )}

      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <form onSubmit={onCancelSubmit} className="w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-semibold text-ink">Cancel booking</h2>
            <p className="mt-1 text-xs text-stone">This cannot be undone.</p>

            <div className="mt-4 space-y-3">
              {refundableAmount > 0 && (
                <label className="flex items-start gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={cancelRefundFull}
                    onChange={(e) => setCancelRefundFull(e.target.checked)}
                    className="mt-1 h-4 w-4"
                  />
                  <span>Also refund {formatNZD(refundableAmount)} in full</span>
                </label>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-stone">Reason</label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={2}
                  className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
                  placeholder="e.g. Customer no-show"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setCancelOpen(false)} disabled={pending} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60">
                Keep booking
              </button>
              <button type="submit" disabled={pending} className="rounded-sm bg-error px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60">
                {pending ? "Cancelling..." : "Confirm cancellation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

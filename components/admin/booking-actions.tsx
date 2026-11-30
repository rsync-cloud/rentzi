"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markBookingClosed,
  cancelBookingAdmin,
  refundBooking,
  resendBookingConfirmation,
  markBalancePaid,
  sendBookingDocumentEmail,
} from "@/app/(admin)/admin/(shell)/bookings/actions";
import { formatNZD } from "@/lib/format";
import { InspectionModal } from "@/components/admin/inspection-modal";
import { ExtendBookingModal } from "@/components/admin/extend-booking-modal";

type Role = "super_admin" | "manager" | "staff" | "read_only";

type Props = {
  bookingId: string;
  reference: string;
  status: string;
  paidAmount: number;
  totalAmount: number;
  paymentStatus: string;
  refundableAmount: number;
  role: Role;
  vehicleName: string;
  vehicleRego: string;
  vehicleOdometer: number;
  pickupOdometer: number | null;
  pickupFuelLevel: string | null;
  pickupDateIso: string;
  returnDateIso: string;
};

export function BookingActions({
  bookingId,
  reference,
  status,
  paidAmount,
  totalAmount,
  paymentStatus,
  refundableAmount,
  role,
  vehicleName,
  vehicleRego,
  vehicleOdometer,
  pickupOdometer,
  pickupFuelLevel,
  pickupDateIso,
  returnDateIso,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<"pickup" | "return" | null>(null);
  const [refundOpen, setRefundOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [resendPending, setResendPending] = useState(false);
  const [resendEmail, setResendEmail] = useState<string | null>(null);
  const [docType, setDocType] = useState<"invoice" | "receipt" | "agreement" | "bond">("invoice");
  const [docSending, setDocSending] = useState(false);
  const [docSentNotice, setDocSentNotice] = useState<string | null>(null);
  const [refundAmountStr, setRefundAmountStr] = useState((refundableAmount / 100).toFixed(2));
  const [refundReason, setRefundReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelRefundFull, setCancelRefundFull] = useState(true);
  const [balanceModalOpen, setBalanceModalOpen] = useState(false);
  const [balanceMethod, setBalanceMethod] = useState<"cash" | "card" | "eftpos" | "external">("cash");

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
    if (!Number.isFinite(cents) || cents <= 0) { setError("Enter a valid refund amount."); return; }
    run(
      () => refundBooking(bookingId, cents, refundReason.trim()),
      () => { setRefundOpen(false); setRefundReason(""); },
    );
  }

  function onResendConfirmation() {
    setError(null);
    setResendEmail(null);
    setResendPending(true);
    (async () => {
      const res = await resendBookingConfirmation(bookingId);
      setResendPending(false);
      if (!res.ok) { setError(res.error); return; }
      setResendEmail(res.email);
    })();
  }

  function onCollectBalance() {
    setError(null);
    startTransition(async () => {
      const res = await markBalancePaid(bookingId, balanceMethod);
      if (!res.ok) { setError(res.error); return; }
      setBalanceModalOpen(false);
      router.refresh();
    });
  }

  function onCancelSubmit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => cancelBookingAdmin(bookingId, cancelReason.trim(), cancelRefundFull),
      () => { setCancelOpen(false); setCancelReason(""); },
    );
  }

  const canCancel = canManagePayments && status !== "Cancelled" && status !== "Closed";
  const isDepositPaid = paymentStatus === "deposit_paid";
  const balanceDue = totalAmount - paidAmount;
  const showCollectBalance =
    canManagePayments && isDepositPaid && balanceDue > 0 && status !== "Cancelled";
  const showMarkHired = canWrite && status === "Confirmed";
  const showMarkReturned = canWrite && (status === "Hired" || status === "Overdue");
  const showClose = canWrite && status === "Returned";
  const showRefund = canManagePayments && refundableAmount > 0;
  const anyAction = showMarkHired || showMarkReturned || showClose || showRefund || canCancel || showCollectBalance;

  if (!anyAction) {
    return (
      <div className="rounded-sm border border-fog bg-white p-5">
      {canWrite && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-sm border border-fog bg-bone/50 p-3">
          <span className="text-xs font-medium text-stone">Send document to customer:</span>
          <select
            aria-label="Document type to email"
            value={docType}
            onChange={(e) => setDocType(e.target.value as "invoice" | "receipt" | "agreement" | "bond")}
            className="rounded-sm border border-fog bg-white px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="invoice">Invoice PDF</option>
            <option value="receipt">Receipt PDF</option>
            <option value="agreement">Rental Agreement PDF</option>
            <option value="bond">Bond Details PDF</option>
          </select>
          <button
            type="button"
            disabled={docSending || pending}
            onClick={handleSendDocument}
            className="rounded-sm border border-bush bg-bush px-3 py-1.5 text-xs font-medium text-bone hover:bg-bush/90 disabled:opacity-50"
          >
            {docSending ? "Sending..." : "Email PDF"}
          </button>
          {docSentNotice && (
            <span className="text-xs font-medium text-success">{docSentNotice}</span>
          )}
          {error && <span className="text-xs font-medium text-error">{error}</span>}
        </div>
      )}

        <p className="eyebrow mb-2">ACTIONS</p>
        <p className="text-sm text-stone">
          {role === "read_only"
            ? "You have read-only access. Ask a manager to change this booking."
            : "No actions available for this booking in its current state."}
        </p>
      </div>
    );
  }

  async function handleSendDocument() {
    setError(null);
    setDocSentNotice(null);
    setDocSending(true);
    try {
      const res = await sendBookingDocumentEmail(bookingId, docType);
      if (!res.ok) {
        setError(res.error);
      } else {
        setDocSentNotice(`Sent ${docType} PDF to ${res.email}`);
        router.refresh();
      }
    } finally {
      setDocSending(false);
    }
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow mb-3">ACTIONS</p>
      {canWrite && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-sm border border-fog bg-bone/50 p-3">
          <span className="text-xs font-medium text-stone">Send document to customer:</span>
          <select
            aria-label="Document type to email"
            value={docType}
            onChange={(e) => setDocType(e.target.value as "invoice" | "receipt" | "agreement" | "bond")}
            className="rounded-sm border border-fog bg-white px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="invoice">Invoice PDF</option>
            <option value="receipt">Receipt PDF</option>
            <option value="agreement">Rental Agreement PDF</option>
            <option value="bond">Bond Details PDF</option>
          </select>
          <button
            type="button"
            disabled={docSending || pending}
            onClick={handleSendDocument}
            className="rounded-sm border border-bush bg-bush px-3 py-1.5 text-xs font-medium text-bone hover:bg-bush/90 disabled:opacity-50"
          >
            {docSending ? "Sending..." : "Email PDF"}
          </button>
          {docSentNotice && (
            <span className="text-xs font-medium text-success">{docSentNotice}</span>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {showMarkHired && (
          <button
            onClick={() => setModalMode("pickup")}
            disabled={pending}
            className="rounded-sm bg-success px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            Check in
          </button>
        )}
        {showMarkReturned && (
          <button
            onClick={() => setModalMode("return")}
            disabled={pending}
            className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
          >
            Check out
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
        {showCollectBalance && (
          <button
            onClick={() => setBalanceModalOpen(true)}
            disabled={pending}
            className="rounded-sm bg-warning px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            Collect balance {formatNZD(balanceDue)}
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
        {(status === "Confirmed" || status === "Hired" || status === "Overdue" || status === "Returned" || status === "Closed") && (
          <button
            onClick={onResendConfirmation}
            disabled={pending || resendPending}
            className="rounded-sm border border-fog px-4 py-2 text-sm font-medium text-stone hover:border-stone hover:text-ink disabled:opacity-60"
          >
            {resendPending ? "Sending..." : "Resend confirmation email"}
          </button>
        )}
        {canManagePayments && (status === "Confirmed" || status === "Hired" || status === "Overdue") && (
          <button
            onClick={() => setExtendOpen(true)}
            disabled={pending}
            className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
          >
            Extend booking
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
          Paid {formatNZD(paidAmount)} of {formatNZD(totalAmount)}
          {isDepositPaid && balanceDue > 0 && (
            <span className="ml-1 text-warning">· {formatNZD(balanceDue)} balance due</span>
          )}
          {" · "}
          refundable {formatNZD(refundableAmount)}
        </p>
      )}

      {error && <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {resendEmail && (
        <p className="mt-3 rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">
          Confirmation email sent to {resendEmail}
        </p>
      )}

      {modalMode && (
        <InspectionModal
          key={`${bookingId}-${modalMode}`}
          mode={modalMode}
          bookingId={bookingId}
          reference={reference}
          vehicleName={vehicleName}
          vehicleRego={vehicleRego}
          currentVehicleOdometer={vehicleOdometer}
          pickupOdometer={pickupOdometer}
          pickupFuelLevel={pickupFuelLevel}
          pickupDateIso={pickupDateIso}
          returnDateIso={returnDateIso}
          onClose={() => setModalMode(null)}
        />
      )}

      {extendOpen && (
        <ExtendBookingModal
          bookingId={bookingId}
          reference={reference}
          vehicleName={vehicleName}
          currentReturnDateIso={returnDateIso}
          pickupDateIso={pickupDateIso}
          currentTotal={paidAmount}
          onClose={() => setExtendOpen(false)}
        />
      )}

      {refundOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <form onSubmit={onRefundSubmit} className="w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-semibold text-ink">Issue refund</h2>
            <p className="mt-1 text-xs text-stone">Max refundable: {formatNZD(refundableAmount)}</p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone">Amount (NZD)</label>
                <input type="number" min={0.01} step={0.01} max={refundableAmount / 100}
                  value={refundAmountStr} onChange={(e) => setRefundAmountStr(e.target.value)}
                  className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone">Reason (internal)</label>
                <textarea value={refundReason} onChange={(e) => setRefundReason(e.target.value)}
                  rows={2} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
                  placeholder="e.g. Late return discount" />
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
                  <input type="checkbox" checked={cancelRefundFull}
                    onChange={(e) => setCancelRefundFull(e.target.checked)} className="mt-1 h-4 w-4" />
                  <span>Also refund {formatNZD(refundableAmount)} in full</span>
                </label>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-stone">Reason</label>
                <textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}
                  rows={2} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
                  placeholder="e.g. Customer request" />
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

      {balanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-semibold text-ink">Collect balance</h2>
            <p className="mt-1 text-xs text-stone">
              Record {formatNZD(balanceDue)} as paid on this booking.
            </p>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-stone">Payment method</label>
              <select
                value={balanceMethod}
                onChange={(e) => setBalanceMethod(e.target.value as "cash" | "card" | "eftpos" | "external")}
                className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="card">Card (EFTPOS terminal)</option>
                <option value="eftpos">EFTPOS</option>
                <option value="external">Other / external</option>
              </select>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBalanceModalOpen(false)}
                disabled={pending}
                className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onCollectBalance}
                disabled={pending}
                className="rounded-sm bg-warning px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
              >
                {pending ? "Recording..." : `Confirm ${formatNZD(balanceDue)} collected`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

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
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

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

const DOC_OPTIONS: readonly DropdownOption[] = [
  { value: "invoice", label: "Invoice PDF" },
  { value: "receipt", label: "Receipt PDF" },
  { value: "agreement", label: "Rental Agreement PDF" },
  { value: "bond", label: "Bond Details PDF" },
];

const PAYMENT_METHOD_OPTIONS: readonly DropdownOption[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card (EFTPOS terminal)" },
  { value: "eftpos", label: "EFTPOS" },
  { value: "external", label: "Other / external" },
];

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
      if (!res.ok) {
        setError(res.error);
        return;
      }
      after?.();
      router.refresh();
    });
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
        setDocSentNotice("Sent " + docType + " PDF to " + res.email);
        router.refresh();
      }
    } finally {
      setDocSending(false);
    }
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
      () => {
        setRefundOpen(false);
        setRefundReason("");
      },
    );
  }

  function onResendConfirmation() {
    setError(null);
    setResendEmail(null);
    setResendPending(true);
    (async () => {
      const res = await resendBookingConfirmation(bookingId);
      setResendPending(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setResendEmail(res.email);
    })();
  }

  function onCollectBalance() {
    setError(null);
    startTransition(async () => {
      const res = await markBalancePaid(bookingId, balanceMethod);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setBalanceModalOpen(false);
      router.refresh();
    });
  }

  function onCancelSubmit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => cancelBookingAdmin(bookingId, cancelReason.trim(), cancelRefundFull),
      () => {
        setCancelOpen(false);
        setCancelReason("");
      },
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
  const showResend =
    status === "Confirmed" ||
    status === "Hired" ||
    status === "Overdue" ||
    status === "Returned" ||
    status === "Closed";
  const showExtend =
    canManagePayments && (status === "Confirmed" || status === "Hired" || status === "Overdue");

  const anyAction =
    showMarkHired ||
    showMarkReturned ||
    showClose ||
    showRefund ||
    canCancel ||
    showCollectBalance ||
    showResend ||
    showExtend;

  return (
    <div className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <div className="border-b border-fog pb-3">
        <p className="eyebrow text-rust">OPERATIONS &amp; DOCUMENTS</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">Booking Actions</h2>
      </div>

      {canWrite && (
        <div className="space-y-2.5 rounded-2xl border border-fog bg-bone/50 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone">
            PDF Documents (View / Email)
          </p>
          <div className="flex flex-col gap-2">
            <CustomDropdown
              ariaLabel="Document type to email"
              value={docType}
              options={DOC_OPTIONS}
              onChange={(v) =>
                setDocType(v as "invoice" | "receipt" | "agreement" | "bond")
              }
            />
            <a
              href={`/api/bookings/${bookingId}/pdf?docType=${docType}&inline=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-[#0B3048]/20 bg-white px-3 text-xs font-semibold text-[#0B3048] transition-colors hover:bg-[#F4F7FA]"
            >
              View PDF ↗
            </a>
            <button
              type="button"
              disabled={docSending || pending}
              onClick={handleSendDocument}
              className="w-full rounded-full bg-bush px-4 py-2 text-xs font-semibold text-bone shadow-2xs transition-colors hover:bg-bush/90 disabled:opacity-50"
            >
              {docSending ? "Sending PDF..." : "Send PDF to customer"}
            </button>
          </div>
          {docSentNotice && (
            <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-950">
              {docSentNotice}
            </p>
          )}
        </div>
      )}

      {!anyAction ? (
        <p className="rounded-2xl border border-fog bg-bone/40 p-3.5 text-xs text-stone">
          {role === "read_only"
            ? "You have read-only access. Ask a manager to modify this booking."
            : "No lifecycle actions available for this booking in its current state."}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {showMarkHired && (
            <button
              type="button"
              onClick={() => setModalMode("pickup")}
              disabled={pending}
              className="w-full rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-800 disabled:opacity-60"
            >
              Check in (Start hire)
            </button>
          )}
          {showMarkReturned && (
            <button
              type="button"
              onClick={() => setModalMode("return")}
              disabled={pending}
              className="w-full rounded-full bg-rust px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
            >
              Check out (Vehicle return)
            </button>
          )}
          {showClose && (
            <button
              type="button"
              onClick={() => run(() => markBookingClosed(bookingId))}
              disabled={pending}
              className="w-full rounded-full bg-bush px-4 py-2.5 text-xs font-semibold text-bone shadow-2xs transition-colors hover:bg-bush/90 disabled:opacity-60"
            >
              Close &amp; finalize booking
            </button>
          )}
          {showCollectBalance && (
            <button
              type="button"
              onClick={() => setBalanceModalOpen(true)}
              disabled={pending}
              className="w-full rounded-full bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-amber-700 disabled:opacity-60"
            >
              Collect balance ({formatNZD(balanceDue)})
            </button>
          )}
          {showExtend && (
            <button
              type="button"
              onClick={() => setExtendOpen(true)}
              disabled={pending}
              className="w-full rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-white disabled:opacity-60"
            >
              Extend rental dates
            </button>
          )}
          {showResend && (
            <button
              type="button"
              onClick={onResendConfirmation}
              disabled={pending || resendPending}
              className="w-full rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
            >
              {resendPending ? "Sending email..." : "Resend confirmation email"}
            </button>
          )}
          {showRefund && (
            <button
              type="button"
              onClick={() => setRefundOpen(true)}
              disabled={pending}
              className="w-full rounded-full border border-fog bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-ink disabled:opacity-60"
            >
              Issue refund
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              disabled={pending}
              className="w-full rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-60"
            >
              Cancel booking
            </button>
          )}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950"
        >
          {error}
        </p>
      )}
      {resendEmail && (
        <p
          role="status"
          className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-950"
        >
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={onRefundSubmit}
            className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-2xl"
          >
            <p className="eyebrow text-rust">PAYMENT REFUND</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">Issue refund</h2>
            <p className="mt-1 text-xs text-stone">
              Max refundable balance: <strong className="price-mono text-ink">{formatNZD(refundableAmount)}</strong>
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone">
                  Amount (NZD)
                </label>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  max={refundableAmount / 100}
                  value={refundAmountStr}
                  onChange={(e) => setRefundAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm price-mono text-ink focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone">
                  Reason (internal)
                </label>
                <textarea
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
                  placeholder="e.g. Early return adjustment"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-full bg-rust px-5 py-2 text-xs font-semibold text-white hover:bg-rust-dark disabled:opacity-60"
              >
                {pending ? "Issuing..." : "Issue refund"}
              </button>
            </div>
          </form>
        </div>
      )}

      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={onCancelSubmit}
            className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-2xl"
          >
            <p className="eyebrow text-rose-800">IRREVERSIBLE ACTION</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">Cancel booking</h2>
            <p className="mt-1 text-xs text-stone">
              This releases the vehicle allocation and marks the booking cancelled.
            </p>
            <div className="mt-4 space-y-3">
              {refundableAmount > 0 && (
                <label className="flex items-start gap-2.5 rounded-2xl border border-fog bg-bone/60 p-3 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={cancelRefundFull}
                    onChange={(e) => setCancelRefundFull(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-rust"
                  />
                  <span>Also refund {formatNZD(refundableAmount)} in full</span>
                </label>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone">
                  Cancellation reason
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
                  placeholder="e.g. Customer requested cancellation"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink hover:bg-white disabled:opacity-60"
              >
                Keep booking
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-full bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {pending ? "Cancelling..." : "Confirm cancellation"}
              </button>
            </div>
          </form>
        </div>
      )}

      {balanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-2xl">
            <p className="eyebrow text-amber-800">BALANCE COLLECTION</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">Collect balance</h2>
            <p className="mt-1 text-xs text-stone">
              Record <strong className="price-mono text-ink">{formatNZD(balanceDue)}</strong> as paid on this booking.
            </p>
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-stone">
                Payment method
              </label>
              <CustomDropdown
                ariaLabel="Payment method"
                value={balanceMethod}
                options={PAYMENT_METHOD_OPTIONS}
                onChange={(val) =>
                  setBalanceMethod(val as "cash" | "card" | "eftpos" | "external")
                }
              />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBalanceModalOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onCollectBalance}
                disabled={pending}
                className="rounded-full bg-amber-600 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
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

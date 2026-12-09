"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateBookingNotes } from "@/app/(admin)/admin/(shell)/bookings/actions";
import { FieldHint } from "@/components/ui/field-hint";

type Role = "super_admin" | "manager" | "staff" | "read_only";

export function BookingNotesEditor({
  bookingId,
  checkoutCustomerNotes = "",
  internalNotes,
  customerNotes,
  role,
}: {
  bookingId: string;
  checkoutCustomerNotes?: string;
  internalNotes: string;
  customerNotes: string;
  role: Role;
}) {
  const router = useRouter();
  const [internal, setInternal] = useState(internalNotes);
  const [customer, setCustomer] = useState(customerNotes);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  const canWrite = role === "super_admin" || role === "manager" || role === "staff";
  const dirty = internal !== internalNotes || customer !== customerNotes;
  const trimmedCheckoutNote = checkoutCustomerNotes.trim();

  function save() {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await updateBookingNotes(bookingId, { internal, customer });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <div className="border-b border-fog pb-3">
        <p className="eyebrow text-stone">NOTES</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">Booking Notes</h2>
      </div>

      {/* 1. Note by Customer (from booking checkout) */}
      <div className="rounded-2xl border border-fog bg-bone/55 p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center text-xs font-semibold text-ink">
            <span>Note by Customer</span>
            <FieldHint text="Submitted directly by the customer during Step 3 of booking checkout." />
          </span>
          <span className="rounded-full border border-fog bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone">
            From checkout
          </span>
        </div>
        {trimmedCheckoutNote ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
            {trimmedCheckoutNote}
          </p>
        ) : (
          <p className="text-xs italic text-stone">
            No note was entered by the customer during booking checkout.
          </p>
        )}
      </div>

      {/* 2. Internal notes (for staff only) */}
      <div className="rounded-2xl border border-fog bg-bone/35 p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="notes-internal" className="inline-flex items-center text-xs font-semibold text-ink">
            <span>Internal notes (for staff only)</span>
            <FieldHint text="Visible only to signed-in admin staff inside this booking record. Customers never see these notes at any stage." />
          </label>
          {canWrite && <span className="text-[10px] text-stone">{internal.length}/2000</span>}
        </div>
        {canWrite ? (
          <textarea
            id="notes-internal"
            value={internal}
            onChange={(e) => {
              setInternal(e.target.value);
              setSuccess(false);
            }}
            rows={3}
            maxLength={2000}
            placeholder="Add operational or handoff notes for staff..."
            className="w-full rounded-xl border border-fog bg-white px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        ) : internalNotes ? (
          <p className="whitespace-pre-wrap text-sm text-ink">{internalNotes}</p>
        ) : (
          <p className="text-xs italic text-stone">No internal staff notes.</p>
        )}
      </div>

      {/* 3. Note for Customer */}
      <div className="rounded-2xl border border-fog bg-bone/35 p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="notes-customer" className="inline-flex items-center text-xs font-semibold text-ink">
            <span>Note for Customer</span>
            <FieldHint text="Stored on the booking record (notesCustomer) for customer-facing booking references and emails when present." />
          </label>
          {canWrite && <span className="text-[10px] text-stone">{customer.length}/2000</span>}
        </div>
        {canWrite ? (
          <textarea
            id="notes-customer"
            value={customer}
            onChange={(e) => {
              setCustomer(e.target.value);
              setSuccess(false);
            }}
            rows={3}
            maxLength={2000}
            placeholder="Notes shown to customer on booking details/documents..."
            className="w-full rounded-xl border border-fog bg-white px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        ) : customerNotes ? (
          <p className="whitespace-pre-wrap text-sm text-ink">{customerNotes}</p>
        ) : (
          <p className="text-xs italic text-stone">No customer-facing note added.</p>
        )}
      </div>

      {canWrite && (
        <>
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-950"
            >
              {error}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-950"
            >
              Notes saved.
            </p>
          )}

          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty}
            className="w-full rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving..." : dirty ? "Save changes" : "No changes"}
          </button>
        </>
      )}
    </div>
  );
}

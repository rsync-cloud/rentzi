"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateBookingNotes } from "@/app/(admin)/admin/(shell)/bookings/actions";
import { FieldHint } from "@/components/ui/field-hint";

type Role = "super_admin" | "manager" | "staff" | "read_only";

export function BookingNotesEditor({
  bookingId,
  internalNotes,
  customerNotes,
  role,
}: {
  bookingId: string;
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

  if (!canWrite) {
    if (!internalNotes && !customerNotes) return null;
    return (
      <div className="space-y-3 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="border-b border-fog pb-3">
          <p className="eyebrow text-stone">NOTES</p>
          <h2 className="mt-1 font-display text-lg font-semibold text-ink">Booking Notes</h2>
        </div>
        {internalNotes && (
          <div className="rounded-2xl border border-fog bg-bone/50 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-stone">
              Internal notes
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{internalNotes}</p>
          </div>
        )}
        {customerNotes && (
          <div className="rounded-2xl border border-fog bg-bone/50 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-stone">
              Customer-visible notes
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{customerNotes}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <div className="border-b border-fog pb-3">
        <p className="eyebrow text-stone">NOTES</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">Booking Notes</h2>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="notes-internal" className="inline-flex items-center text-xs font-semibold text-stone">
            <span>Internal notes (staff only)</span>
            <FieldHint text="Visible only to signed-in admin staff inside this booking record. Customers never see these notes at any stage." />
          </label>
          <span className="text-[10px] text-stone">{internal.length}/2000</span>
        </div>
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
          className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="notes-customer" className="inline-flex items-center text-xs font-semibold text-stone">
            <span>Customer-visible notes</span>
            <FieldHint text="Stored on the booking record (notesCustomer) for customer-facing booking references and emails when present; internal staff notes stay private to admin users." />
          </label>
          <span className="text-[10px] text-stone">{customer.length}/2000</span>
        </div>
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
          className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
      </div>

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
    </div>
  );
}

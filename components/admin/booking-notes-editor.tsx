"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateBookingNotes } from "@/app/(admin)/admin/(shell)/bookings/actions";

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
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.refresh();
    });
  }

  // Read-only: show notes as text, no textareas
  if (!canWrite) {
    if (!internalNotes && !customerNotes) return null;
    return (
      <div className="rounded-sm border border-fog bg-white p-5 space-y-3">
        <p className="eyebrow">NOTES</p>
        {internalNotes && (
          <div>
            <p className="text-xs font-medium text-stone">Internal notes</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{internalNotes}</p>
          </div>
        )}
        {customerNotes && (
          <div>
            <p className="text-xs font-medium text-stone">Customer-visible notes</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{customerNotes}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-5 space-y-4">
      <p className="eyebrow">NOTES</p>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Internal notes (staff only)
        </label>
        <textarea
          value={internal}
          onChange={(e) => { setInternal(e.target.value); setSuccess(false); }}
          rows={3}
          maxLength={2000}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Customer-visible notes
        </label>
        <textarea
          value={customer}
          onChange={(e) => { setCustomer(e.target.value); setSuccess(false); }}
          rows={3}
          maxLength={2000}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>

      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}

      <button
        onClick={save}
        disabled={pending || !dirty}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Saving..." : dirty ? "Save notes" : "No changes"}
      </button>
    </div>
  );
}

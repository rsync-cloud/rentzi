"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCustomerNotes } from "@/app/(admin)/admin/(shell)/customers/actions";
import { FieldHint } from "@/components/ui/field-hint";

export function CustomerNotesEditor({
  customerId,
  initial,
  canWrite,
}: {
  customerId: string;
  initial: string;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!canWrite) {
    return (
      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-3 flex items-center gap-1.5 border-b border-fog pb-3">
          <p className="eyebrow text-stone">CUSTOMER NOTES (STAFF ONLY)</p>
          <FieldHint text="Internal CRM notes attached to this customer profile. Visible only to admin staff and never shown to customers." />
        </div>
        <p className="whitespace-pre-wrap rounded-2xl border border-fog/70 bg-bone/40 p-4 text-sm leading-relaxed text-ink">
          {initial || "No internal notes recorded for this customer."}
        </p>
      </section>
    );
  }

  const dirty = notes !== initial;

  function save() {
    if (!dirty || pending) return;
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await updateCustomerNotes(customerId, notes);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <section className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fog pb-3">
        <div>
          <p className="eyebrow text-stone">CRM NOTES</p>
          <h2 className="mt-1 inline-flex items-center font-display text-lg font-semibold text-ink">
            <span>Internal customer notes</span>
            <FieldHint text="Visible only to signed-in admin staff on this customer profile. Customers never see these notes." />
          </h2>
        </div>
        <span className="text-[11px] font-medium text-stone">{notes.length}/2000</span>
      </div>

      <div>
        <label htmlFor="customer-notes-input" className="sr-only">
          Internal customer notes
        </label>
        <textarea
          id="customer-notes-input"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            setSuccess(false);
            setError(null);
          }}
          rows={4}
          maxLength={2000}
          placeholder="Add driver preferences, VIP notes, licence verification details, or follow-up reminders for staff..."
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
          Customer notes saved.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={save}
          disabled={pending || !dirty}
          className="rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving..." : dirty ? "Save notes" : "No changes"}
        </button>
        {dirty && !pending && (
          <button
            type="button"
            onClick={() => {
              setNotes(initial);
              setError(null);
              setSuccess(false);
            }}
            className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white"
          >
            Discard
          </button>
        )}
      </div>
    </section>
  );
}

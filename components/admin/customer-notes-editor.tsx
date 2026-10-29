"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCustomerNotes } from "@/app/(admin)/admin/(shell)/customers/actions";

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
      <div className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-3">NOTES</p>
        <p className="whitespace-pre-wrap text-sm text-stone">{initial || "No notes."}</p>
      </div>
    );
  }

  const dirty = notes !== initial;

  function save() {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await updateCustomerNotes(customerId, notes);
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-5 space-y-3">
      <p className="eyebrow">NOTES</p>
      <textarea
        value={notes}
        onChange={(e) => { setNotes(e.target.value); setSuccess(false); }}
        rows={4}
        maxLength={2000}
        className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
      />
      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved.</p>}
      <button onClick={save} disabled={pending || !dirty}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40">
        {pending ? "Saving..." : dirty ? "Save notes" : "No changes"}
      </button>
    </div>
  );
}

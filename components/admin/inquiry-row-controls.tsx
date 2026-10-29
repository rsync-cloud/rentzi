"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateInquiryStatus, updateInquiryNotes } from "@/app/(admin)/admin/(shell)/inquiries/actions";

const STATUSES = ["New", "Contacted", "Converted", "Lost"] as const;

export function InquiryRowControls({
  leadId,
  status,
  notes,
  canWrite,
}: {
  leadId: string;
  status: string;
  notes: string;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState(notes);

  function changeStatus(newStatus: string) {
    if (!canWrite) return;
    setError(null);
    startTransition(async () => {
      const res = await updateInquiryStatus(leadId, newStatus);
      if (!res.ok) { setError(res.error); return; }
      router.refresh();
    });
  }

  function saveNotes() {
    setError(null);
    startTransition(async () => {
      const res = await updateInquiryNotes(leadId, notesDraft);
      if (!res.ok) { setError(res.error); return; }
      setNotesOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canWrite ? (
        <select
          value={status}
          onChange={(e) => changeStatus(e.target.value)}
          disabled={pending}
          className="rounded-sm border border-fog bg-bone px-2 py-1 text-xs"
        >
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      ) : (
        <span className="text-xs text-stone">{status}</span>
      )}
      <button
        onClick={() => setNotesOpen(true)}
        className="rounded-sm border border-fog px-2 py-1 text-xs text-stone hover:border-stone hover:text-ink"
      >
        Notes
      </button>
      {error && <span className="text-[10px] text-error">{error}</span>}

      {notesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-md rounded-sm border border-fog bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-semibold text-ink">Notes</h3>
            <textarea
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              rows={4}
              maxLength={2000}
              className="mt-3 w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setNotesOpen(false)} disabled={pending} className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60">
                Cancel
              </button>
              <button onClick={saveNotes} disabled={pending} className="rounded-sm bg-rust px-3 py-1.5 text-xs font-medium text-white hover:bg-rust-dark disabled:opacity-60">
                {pending ? "Saving..." : "Save notes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

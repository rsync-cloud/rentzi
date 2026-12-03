"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateInquiryStatus, updateInquiryNotes } from "@/app/(admin)/admin/(shell)/inquiries/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

const STATUSES = ["New", "Contacted", "Converted", "Lost"] as const;

const STATUS_OPTIONS: readonly DropdownOption[] = STATUSES.map((s) => ({
  value: s,
  label: s,
}));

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
    if (!canWrite || pending || newStatus === status) return;
    setError(null);
    startTransition(async () => {
      const res = await updateInquiryStatus(leadId, newStatus);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function saveNotes() {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const res = await updateInquiryNotes(leadId, notesDraft);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotesOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-wrap items-center justify-end gap-2">
      {canWrite ? (
        <div className={`w-[132px] text-left ${pending ? "pointer-events-none opacity-60" : ""}`}>
          <CustomDropdown
            ariaLabel="Change inquiry status"
            value={status}
            options={STATUS_OPTIONS}
            onChange={changeStatus}
          />
        </div>
      ) : (
        <span className="rounded-full bg-bone px-2.5 py-1 text-xs font-medium text-stone">
          {status}
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          setNotesDraft(notes);
          setError(null);
          setNotesOpen(true);
        }}
        className="rounded-full border border-fog bg-bone px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
      >
        Notes
      </button>
      {error && (
        <span
          role="alert"
          className="text-[11px] font-medium text-rose-800"
          title={error}
        >
          {error}
        </span>
      )}

      {notesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 text-left backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-2xl">
            <p className="eyebrow text-rust">INQUIRY NOTES</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">
              Staff notes
            </h3>
            <p className="mt-1 text-xs text-stone">
              Internal follow-up notes for this inquiry.
            </p>
            <textarea
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Add call summary, availability notes, or follow-up details..."
              className="mt-3 w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
            <div className="mt-1 flex justify-end text-[10px] text-stone">
              {notesDraft.length}/2000
            </div>
            {error && (
              <p
                role="alert"
                className="mt-2 rounded-xl border border-rose-400 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-950"
              >
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNotesOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveNotes}
                disabled={pending}
                className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
              >
                {pending ? "Saving..." : "Save notes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

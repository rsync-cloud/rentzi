"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setReviewStatus, setReviewResponse } from "@/app/(admin)/admin/(shell)/reviews/actions";

export function ReviewRowControls({
  reviewId,
  status,
  adminResponse,
  canWrite,
}: {
  reviewId: string;
  status: string;
  adminResponse: string | null;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [responseOpen, setResponseOpen] = useState(false);
  const [responseDraft, setResponseDraft] = useState(adminResponse ?? "");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) { setError(res.error); return; }
      after?.();
      router.refresh();
    });
  }

  if (!canWrite) {
    return <span className="text-xs text-stone">{status === "Pending" ? "Awaiting" : status}</span>;
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {status !== "Approved" && (
        <button
          onClick={() => run(() => setReviewStatus(reviewId, "Approved"))}
          disabled={pending}
          className="rounded-sm bg-success px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          Approve
        </button>
      )}
      {status !== "Rejected" && (
        <button
          onClick={() => setRejectOpen(true)}
          disabled={pending}
          className="rounded-sm border border-error px-2.5 py-1 text-xs font-medium text-error hover:bg-error hover:text-white disabled:opacity-60"
        >
          Reject
        </button>
      )}
      <button
        onClick={() => setResponseOpen(true)}
        disabled={pending}
        className="rounded-sm border border-fog px-2.5 py-1 text-xs text-stone hover:border-stone hover:text-ink"
      >
        {adminResponse ? "Edit response" : "Respond"}
      </button>

      {error && <span className="w-full text-right text-[10px] text-error">{error}</span>}

      {responseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-md rounded-sm border border-fog bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-semibold text-ink">Admin response</h3>
            <p className="mt-1 text-xs text-stone">Shown publicly under the review on the customer site.</p>
            <textarea
              value={responseDraft}
              onChange={(e) => setResponseDraft(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Thank you for the kind words…"
              className="mt-3 w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={() => setResponseOpen(false)}
                disabled={pending}
                className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  run(
                    () => setReviewResponse(reviewId, responseDraft),
                    () => setResponseOpen(false),
                  )
                }
                disabled={pending}
                className="rounded-sm bg-rust px-3 py-1.5 text-xs font-medium text-white hover:bg-rust-dark disabled:opacity-60"
              >
                {pending ? "Saving…" : "Save response"}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-md rounded-sm border border-fog bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-semibold text-ink">Reject review</h3>
            <p className="mt-1 text-xs text-stone">
              Adds an internal reason. The review will not appear on the customer site.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="e.g. Off-topic or abuse"
              className="mt-3 w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={() => setRejectOpen(false)}
                disabled={pending}
                className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  run(
                    () => setReviewStatus(reviewId, "Rejected", rejectReason.trim()),
                    () => { setRejectOpen(false); setRejectReason(""); },
                  )
                }
                disabled={pending}
                className="rounded-sm bg-error px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
              >
                {pending ? "…" : "Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

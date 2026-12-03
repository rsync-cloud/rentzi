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

  function run(
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
    after?: () => void,
  ) {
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

  if (!canWrite) {
    return (
      <span className="rounded-full bg-fog px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-stone">
        {status === "Pending" ? "Awaiting" : status}
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {status !== "Approved" && (
        <button
          type="button"
          onClick={() => run(() => setReviewStatus(reviewId, "Approved"))}
          disabled={pending}
          className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-700 disabled:opacity-60"
        >
          Approve
        </button>
      )}
      {status !== "Rejected" && (
        <button
          type="button"
          onClick={() => setRejectOpen(true)}
          disabled={pending}
          className="rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-60"
        >
          Reject
        </button>
      )}
      <button
        type="button"
        onClick={() => setResponseOpen(true)}
        disabled={pending}
        className="rounded-full border border-fog bg-bone px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust disabled:opacity-60"
      >
        {adminResponse ? "Edit response" : "Respond"}
      </button>

      {error && (
        <span className="w-full text-right text-xs font-medium text-rose-800">{error}</span>
      )}

      {responseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-semibold text-ink">Admin response</h3>
            <p className="mt-1 text-xs text-stone">
              Shown publicly under the review on the customer site.
            </p>
            <textarea
              value={responseDraft}
              onChange={(e) => setResponseDraft(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Thank you for the kind words…"
              className="mt-3 w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResponseOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => setReviewResponse(reviewId, responseDraft),
                    () => setResponseOpen(false),
                  )
                }
                disabled={pending}
                className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
              >
                {pending ? "Saving…" : "Save response"}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-semibold text-ink">Reject review</h3>
            <p className="mt-1 text-xs text-stone">
              Adds an internal reason. The review will not appear on the customer site.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="e.g. Off-topic or abuse"
              className="mt-3 w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => setReviewStatus(reviewId, "Rejected", rejectReason.trim()),
                    () => {
                      setRejectOpen(false);
                      setRejectReason("");
                    },
                  )
                }
                disabled={pending}
                className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rose-700 disabled:opacity-60"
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

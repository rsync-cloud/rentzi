"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitReview } from "@/app/(customer)/account/bookings/actions";

export function ReviewSubmissionForm({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await submitReview({ bookingId, rating, title, body });
      if (!res.ok) { setError(res.error); return; }
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">Rating</label>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              className={`text-2xl leading-none ${n <= rating ? "text-rust" : "text-fog"}`}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
            >
              ★
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="title" className="mb-1 block text-xs font-medium text-stone">Title <span className="text-stone/60">(optional)</span></label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          className="w-full rounded-sm border border-fog bg-white px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label htmlFor="body" className="mb-1 block text-xs font-medium text-stone">Your review</label>
        <textarea
          id="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          maxLength={1000}
          placeholder="How was the car, the pickup, the team?"
          className="w-full rounded-sm border border-fog bg-white px-3 py-2 text-sm"
        />
      </div>
      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      <button
        type="submit"
        disabled={pending || body.trim().length < 10}
        className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Submitting…" : "Submit review"}
      </button>
      <p className="text-[11px] text-stone">Reviews are moderated before appearing on the site.</p>
    </form>
  );
}

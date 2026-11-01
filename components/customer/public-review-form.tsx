"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitPublicReview } from "@/app/(customer)/review/actions";

export function PublicReviewForm({ token, reviewFor }: { token: string; reviewFor: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const canSubmit = body.trim().length >= 10;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      const res = await submitPublicReview({ token, rating, title, body });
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
              className={`text-3xl leading-none ${n <= rating ? "text-rust" : "text-fog"}`}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
            >
              {"\u2605"}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="rtitle" className="mb-1 block text-xs font-medium text-stone">
          Title <span className="text-stone/60">(optional)</span>
        </label>
        <input
          id="rtitle"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="e.g. Clean car, easy pickup"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label htmlFor="rbody" className="mb-1 block text-xs font-medium text-stone">
          Your review <span className="text-rust">*</span>
        </label>
        <textarea
          id="rbody"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={5}
          maxLength={1000}
          required
          placeholder={`How was the car, the pickup, the team?`}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
        <p className="mt-1 text-[11px] text-stone">{body.length}/1000 characters (min 10)</p>
      </div>
      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !canSubmit}
        className="w-full rounded-sm bg-rust px-5 py-3 text-base font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Submitting…" : "Submit review"}
      </button>
      <p className="text-[11px] text-stone">
        Reviews are moderated before appearing on the site. Thanks for {reviewFor ? `renting with us, ${reviewFor}` : "renting with us"}.
      </p>
    </form>
  );
}

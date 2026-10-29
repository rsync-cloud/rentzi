"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { linkExistingBookings } from "@/app/(customer)/account/actions";

export function WelcomeForm({ bookingCount }: { bookingCount: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function link() {
    setError(null);
    startTransition(async () => {
      const res = await linkExistingBookings();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push("/account");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={link}
          disabled={pending}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
        >
          {pending
            ? "Linking…"
            : `Attach ${bookingCount} booking${bookingCount === 1 ? "" : "s"}`}
        </button>
        <a
          href="/account"
          className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
        >
          Skip for now
        </a>
      </div>
    </div>
  );
}

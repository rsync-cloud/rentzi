"use client";

import { useState, useTransition } from "react";
import { sendResumeLink } from "@/app/(customer)/booking/actions";

export function ResumeLinkButton({ bookingId }: { bookingId: string }) {
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send() {
    setError(null);
    setStatus("idle");
    startTransition(async () => {
      const res = await sendResumeLink(bookingId);
      if (!res.ok) {
        setError(res.error);
        setStatus("error");
        return;
      }
      setStatus("sent");
    });
  }

  if (status === "sent") {
    return (
      <p className="rounded-sm border border-success/40 bg-success/5 px-3 py-2 text-xs text-success">
        ✓ Link sent. Check your inbox - valid for 24 hours.
      </p>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={send}
        disabled={pending}
        className="text-xs font-medium text-rust hover:underline disabled:opacity-60"
      >
        {pending ? "Sending…" : "Email me a link to resume this booking"}
      </button>
      {error && <p className="mt-1 text-xs text-error">{error}</p>}
    </div>
  );
}

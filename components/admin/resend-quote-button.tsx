"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resendQuoteEmail } from "@/app/(admin)/admin/(shell)/quotes/actions";

export function ResendQuoteButton({ quoteId }: { quoteId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    if (pending) return;
    setState("idle");
    setError(null);
    startTransition(async () => {
      const res = await resendQuoteEmail(quoteId);
      if (!res.ok) {
        setError(res.error);
        setState("error");
        return;
      }
      setState("sent");
      router.refresh();
      setTimeout(() => setState("idle"), 3000);
    });
  }

  if (state === "sent") {
    return (
      <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-900">
        Sent
      </span>
    );
  }

  if (state === "error") {
    return (
      <span
        className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-rose-900"
        title={error ?? "Failed"}
      >
        Failed
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust disabled:opacity-60"
    >
      {pending ? "Sending..." : "Resend"}
    </button>
  );
}

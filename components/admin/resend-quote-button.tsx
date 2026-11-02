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
      <span className="rounded-sm border border-success/40 bg-success/10 px-2.5 py-1 text-[10px] font-medium text-success">
        Sent
      </span>
    );
  }

  if (state === "error") {
    return (
      <span
        className="rounded-sm border border-error/40 bg-error/10 px-2.5 py-1 text-[10px] text-error"
        title={error ?? "Failed"}
      >
        Failed
      </span>
    );
  }

  return (
    <button
      onClick={onClick}
      disabled={pending}
      className="rounded-sm border border-fog px-2.5 py-1 text-xs text-stone hover:border-stone hover:text-ink disabled:opacity-60"
    >
      {pending ? "..." : "Resend"}
    </button>
  );
}

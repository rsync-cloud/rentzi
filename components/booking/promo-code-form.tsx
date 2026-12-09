"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { validatePromo, clearPromo } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

export function PromoCodeForm({
  bookingId,
  appliedCode,
}: {
  bookingId: string;
  appliedCode: string | null;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function apply(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await validatePromo(bookingId, code);
      if (!res.ok) {
        setMessage({ kind: "error", text: res.error });
        return;
      }
      if (res.promoWon) {
        setMessage({
          kind: "ok",
          text: `Promo applied: ${res.appliedLabel} (-${formatNZD(res.appliedAmount)})`,
        });
      } else {
        setMessage({
          kind: "warn",
          text: `Promo valid, but "${res.winnerLabel}" gives a bigger saving (-${formatNZD(res.appliedAmount)}), so that's applied instead.`,
        });
      }
      setCode("");
      router.refresh();
    });
  }

  function remove() {
    setMessage(null);
    startTransition(async () => {
      const res = await clearPromo(bookingId);
      if (!res.ok) {
        setMessage({ kind: "error", text: res.error });
        return;
      }
      setMessage({ kind: "ok", text: "Promo code removed." });
      router.refresh();
    });
  }

  if (appliedCode) {
    return (
      <div className="rounded-xl border border-fog bg-bone/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
              Promo code
            </p>
            <p className="price-mono mt-0.5 truncate text-xs font-semibold text-ink">
              {appliedCode}
            </p>
          </div>
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="shrink-0 text-xs font-semibold text-error hover:underline disabled:opacity-60"
          >
            Remove
          </button>
        </div>
        {message && <MessageLine {...message} />}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-fog bg-bone/60 p-3">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone">
        Promo code
      </p>
      <form onSubmit={apply} className="flex items-center gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Enter code"
          maxLength={30}
          className="price-mono min-w-0 flex-1 rounded-lg border border-fog bg-white px-2.5 py-1.5 text-xs text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/20"
        />
        <button
          type="submit"
          disabled={pending || code.trim().length < 2}
          className="shrink-0 rounded-lg border border-ink bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "…" : "Apply"}
        </button>
      </form>
      {message && <MessageLine {...message} />}
    </div>
  );
}

function MessageLine({ kind, text }: { kind: "ok" | "warn" | "error"; text: string }) {
  const styles = {
    ok: "border-success/40 bg-success/5 text-success",
    warn: "border-warning/40 bg-warning/5 text-warning",
    error: "border-error/40 bg-error/10 text-error",
  }[kind];

  return (
    <p className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${styles}`}>
      {text}
    </p>
  );
}

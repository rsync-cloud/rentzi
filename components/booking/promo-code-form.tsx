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
      <div className="rounded-sm border border-fog bg-white p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="eyebrow">PROMO CODE</p>
            <p className="mt-1 price-mono text-sm text-ink">{appliedCode}</p>
          </div>
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="text-xs text-error hover:underline disabled:opacity-60"
          >
            Remove
          </button>
        </div>
        {message && <MessageLine {...message} />}
      </div>
    );
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-4">
      <p className="eyebrow mb-2">PROMO CODE</p>
      <form onSubmit={apply} className="flex gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Enter code"
          maxLength={30}
          className="flex-1 rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
        />
        <button
          type="submit"
          disabled={pending || code.trim().length < 2}
          className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:cursor-not-allowed disabled:opacity-40"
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
    <p className={`mt-2 rounded-sm border px-3 py-2 text-xs ${styles}`}>
      {text}
    </p>
  );
}

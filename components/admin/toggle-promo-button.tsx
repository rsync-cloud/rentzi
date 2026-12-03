"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { togglePromoCodeActive } from "@/app/(admin)/admin/(shell)/discounts/actions";

export function TogglePromoButton({ promoId, active }: { promoId: string; active: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    setError(null);
    startTransition(async () => {
      const res = await togglePromoCodeActive(promoId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className="rounded-full border border-fog bg-white px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "…" : active ? "Deactivate" : "Activate"}
      </button>
      {error && <p className="mt-1 text-[10px] font-medium text-rose-800">{error}</p>}
    </div>
  );
}

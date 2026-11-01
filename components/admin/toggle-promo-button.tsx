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
      if (!res.ok) { setError(res.error); return; }
      router.refresh();
    });
  }

  return (
    <div className="text-right">
      <button
        onClick={toggle}
        disabled={pending}
        className="rounded-sm border border-fog px-2.5 py-1 text-xs text-stone hover:border-stone hover:text-ink disabled:opacity-60"
      >
        {pending ? "…" : active ? "Deactivate" : "Activate"}
      </button>
      {error && <p className="mt-1 text-[10px] text-error">{error}</p>}
    </div>
  );
}

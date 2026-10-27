"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Extra } from "@prisma/client";
import { updateExtras } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

export function ExtrasForm({
  bookingId, extras, initial,
}: {
  bookingId: string;
  extras: Extra[];
  initial: { extraId: string; quantity: number }[];
}) {
  const router = useRouter();
  const visibleExtras = extras.filter((e) => e.name !== "Additional driver");
  const [sel, setSel] = useState<Record<string, number>>(
    Object.fromEntries(initial.map((i) => [i.extraId, i.quantity])),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const initialRender = useRef(true);

  // Debounced auto-save whenever `sel` changes
  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSaving(true);
      setError(null);
      const payload = Object.entries(sel).map(([extraId, quantity]) => ({ extraId, quantity }));
      const res = await updateExtras(bookingId, payload);
      setSaving(false);
      if (!res.ok) { setError(res.error); return; }
      router.refresh();
    }, 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);

  function toggle(id: string) {
    setSel((s) => {
      const next = { ...s };
      if (next[id]) delete next[id];
      else next[id] = 1;
      return next;
    });
  }

  function saveAndContinue() {
    // Force-save immediately before navigating (bypass debounce)
    setError(null);
    startTransition(async () => {
      const payload = Object.entries(sel).map(([extraId, quantity]) => ({ extraId, quantity }));
      const res = await updateExtras(bookingId, payload);
      if (!res.ok) { setError(res.error); return; }
      router.push(`/booking/${bookingId}/insurance`);
    });
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-fog rounded-sm border border-fog bg-white">
        {visibleExtras.map((e) => {
          const checked = !!sel[e.id];
          return (
            <li key={e.id} className="flex items-center justify-between p-4">
              <label className="flex flex-1 items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={checked} onChange={() => toggle(e.id)} className="h-4 w-4" />
                <div>
                  <p className="text-sm font-medium text-ink">{e.name}</p>
                  <p className="text-xs text-stone">
                    {e.flatPrice ? `${formatNZD(e.flatPrice)} flat` : `${formatNZD(e.pricePerDay ?? 0)}/day`}
                  </p>
                </div>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-3">
        <p className="text-xs text-stone">
          {saving ? "Saving…" : "Changes save automatically"}
        </p>
        <button onClick={saveAndContinue} disabled={pending || saving} className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
          {pending ? "Saving…" : "Save and continue"}
        </button>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

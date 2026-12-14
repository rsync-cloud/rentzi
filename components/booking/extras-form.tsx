"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Extra } from "@prisma/client";
import { updateExtras } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

export type OohInfo = {
  pickupOoh: boolean;
  returnOoh: boolean;
  feeCents: number;
  feePerEventCents: number;
  pickupFormatted: string;
  returnFormatted: string;
  pickupLocationName: string;
  returnLocationName: string;
  businessHoursDisplay: Array<{
    locationName: string;
    days: Array<{ label: string; hours: string }>;
  }>;
};

export function ExtrasForm({
  bookingId,
  extras,
  initial,
  oohInfo,
  days = 1,
  hideContinueButton = false,
}: {
  bookingId: string;
  extras: Extra[];
  initial: { extraId: string; quantity: number }[];
  oohInfo: OohInfo;
  days?: number;
  hideContinueButton?: boolean;
}) {
  const router = useRouter();
  const visibleExtras = extras.filter(
    (e) =>
      e.name !== "Additional driver" &&
      e.name !== "After-hours pickup / drop-off" &&
      e.name !== "After-hours pickup",
  );
  const [sel, setSel] = useState<Record<string, number>>(
    Object.fromEntries(initial.map((i) => [i.extraId, Math.max(1, Math.min(10, i.quantity))])),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const initialRender = useRef(true);

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSaving(true);
      setError(null);
      const payload = Object.entries(sel)
        .filter(([, qty]) => qty > 0)
        .map(([extraId, quantity]) => ({
          extraId,
          quantity: Math.max(1, Math.min(10, Math.round(quantity))),
        }));
      const res = await updateExtras(bookingId, payload);
      setSaving(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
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

  function setQuantity(id: string, qty: number) {
    const clamped = Math.max(1, Math.min(10, Math.round(qty) || 1));
    setSel((s) => ({ ...s, [id]: clamped }));
  }

  const safeDays = Math.max(1, days);

  return (
    <div className="space-y-4 font-sans">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {visibleExtras.map((e) => {
          const qty = sel[e.id] ?? 0;
          const checked = qty > 0;
          const unitRate = e.flatPrice ?? (e.pricePerDay ?? 0) * safeDays;
          const lineTotal = unitRate * Math.max(1, qty);

          return (
            <div
              key={e.id}
              role="button"
              tabIndex={0}
              aria-pressed={checked}
              onClick={() => toggle(e.id)}
              onKeyDown={(ev) => {
                if (ev.key === "Enter" || ev.key === " ") {
                  ev.preventDefault();
                  toggle(e.id);
                }
              }}
              className={`flex cursor-pointer select-none flex-col justify-between gap-3 rounded-xl border p-3.5 transition-all focus:outline-none focus:ring-2 focus:ring-[#008B8B]/50 ${
                checked
                  ? "border-[#0B3048] bg-[#0B3048]/5 shadow-2xs dark:border-[#B9F12F] dark:bg-[#B9F12F]/10"
                  : "border-fog bg-bone/40 hover:border-[#008B8B] hover:bg-bone/75 dark:hover:border-[#B9F12F]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {}}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="pointer-events-none mt-0.5 h-4 w-4 rounded accent-[#0B3048]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{e.name}</span>
                    {e.description && (
                      <span className="mt-0.5 block text-xs text-stone">{e.description}</span>
                    )}
                  </span>
                </div>
                <span className="shrink-0 rounded-full border border-fog bg-white px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-ink dark:text-[#F2F0EA]">
                  {e.flatPrice
                    ? `${formatNZD(e.flatPrice)} flat`
                    : `${formatNZD(e.pricePerDay ?? 0)}/day`}
                </span>
              </div>

              {checked && (
                <div
                  onClick={(ev) => ev.stopPropagation()}
                  className="flex cursor-default items-center justify-between gap-3 border-t border-fog/80 pt-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold uppercase tracking-wide text-stone">
                      Qty
                    </span>
                    <div className="inline-flex items-center rounded-lg border border-fog bg-white">
                      <button
                        type="button"
                        aria-label={`Decrease ${e.name} quantity`}
                        onClick={() => setQuantity(e.id, qty - 1)}
                        disabled={qty <= 1}
                        className="px-2 py-1 font-mono font-bold text-ink disabled:opacity-40"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        aria-label={`${e.name} quantity`}
                        value={qty}
                        onChange={(ev) => setQuantity(e.id, Number(ev.target.value))}
                        className="w-11 border-x border-fog bg-white py-1 text-center font-mono text-xs font-semibold tabular-nums text-ink"
                      />
                      <button
                        type="button"
                        aria-label={`Increase ${e.name} quantity`}
                        onClick={() => setQuantity(e.id, qty + 1)}
                        disabled={qty >= 10}
                        className="px-2 py-1 font-mono font-bold text-ink disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-ink">
                    {formatNZD(lineTotal)}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {oohInfo.feeCents > 0 && (
        <div className="rounded-xl border border-fog bg-bone p-4">
          <p className="eyebrow">OUT-OF-HOURS FEES</p>
          <p className="mt-2 text-sm text-stone">
            We charge{" "}
            <strong className="font-mono tabular-nums text-ink">
              {formatNZD(oohInfo.feePerEventCents)}
            </strong>{" "}
            per pickup or return outside business hours.
          </p>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-fog bg-white p-3.5">
              <p className="text-xs font-semibold text-ink">Your booking</p>
              <ul className="mt-2 space-y-1.5 text-xs">
                <li className={oohInfo.pickupOoh ? "text-warning" : "text-stone"}>
                  <span className="font-medium">Pickup:</span> {oohInfo.pickupFormatted} (
                  {oohInfo.pickupLocationName})
                  {oohInfo.pickupOoh ? (
                    <span className="block font-mono tabular-nums text-warning">
                      - outside hours, +{formatNZD(oohInfo.feePerEventCents)}
                    </span>
                  ) : (
                    <span className="block text-stone">- within hours</span>
                  )}
                </li>
                <li className={oohInfo.returnOoh ? "text-warning" : "text-stone"}>
                  <span className="font-medium">Return:</span> {oohInfo.returnFormatted} (
                  {oohInfo.returnLocationName})
                  {oohInfo.returnOoh ? (
                    <span className="block font-mono tabular-nums text-warning">
                      - outside hours, +{formatNZD(oohInfo.feePerEventCents)}
                    </span>
                  ) : (
                    <span className="block text-stone">- within hours</span>
                  )}
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {!hideContinueButton && (
        <button
          type="button"
          disabled={pending || saving}
          onClick={() =>
            startTransition(async () => {
              const payload = Object.entries(sel)
                .filter(([, qty]) => qty > 0)
                .map(([extraId, quantity]) => ({ extraId, quantity }));
              const res = await updateExtras(bookingId, payload);
              if (!res.ok) {
                setError(res.error);
                return;
              }
              router.push(`/booking/${bookingId}/details`);
            })
          }
          className="rounded-full bg-[#0B3048] px-6 py-2.5 text-sm font-semibold text-[#F2F0EA]"
        >
          {pending ? "Saving..." : "Continue"}
        </button>
      )}
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

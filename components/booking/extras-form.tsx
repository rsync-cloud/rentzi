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
  hideContinueButton = false,
}: {
  bookingId: string;
  extras: Extra[];
  initial: { extraId: string; quantity: number }[];
  oohInfo: OohInfo;
  hideContinueButton?: boolean;
}) {
  const router = useRouter();
  const visibleExtras = extras.filter(
    (e) => e.name !== "Additional driver" && e.name !== "After-hours pickup / drop-off" && e.name !== "After-hours pickup",
  );
  const [sel, setSel] = useState<Record<string, number>>(
    Object.fromEntries(initial.map((i) => [i.extraId, i.quantity])),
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
      const payload = Object.entries(sel).map(([extraId, quantity]) => ({
        extraId,
        quantity,
      }));
      const res = await updateExtras(bookingId, payload);
      setSaving(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    }, 400);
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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {visibleExtras.map((e) => {
          const checked = !!sel[e.id];
          return (
            <label
              key={e.id}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                checked
                  ? "border-rust bg-rust/5 shadow-2xs"
                  : "border-fog bg-bone/40 hover:border-stone/50 hover:bg-bone/75"
              }`}
            >
              <span className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(e.id)}
                  className="h-4 w-4 accent-rust"
                />
                <span className="text-sm font-medium text-ink">{e.name}</span>
              </span>
              <span className="price-mono shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-stone border border-fog">
                {e.flatPrice
                  ? `${formatNZD(e.flatPrice)} flat`
                  : `${formatNZD(e.pricePerDay ?? 0)}/day`}
              </span>
            </label>
          );
        })}
      </div>

      {oohInfo.feeCents > 0 && (
        <div className="rounded-xl border border-fog bg-bone p-4">
          <p className="eyebrow">OUT-OF-HOURS FEES</p>
          <p className="mt-2 text-sm text-stone">
            We charge{" "}
            <strong className="text-ink">{formatNZD(oohInfo.feePerEventCents)}</strong>{" "}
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
                    <span className="block text-warning">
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
                    <span className="block text-warning">
                      - outside hours, +{formatNZD(oohInfo.feePerEventCents)}
                    </span>
                  ) : (
                    <span className="block text-stone">- within hours</span>
                  )}
                </li>
              </ul>
              {oohInfo.feeCents > 0 && (
                <p className="mt-3 border-t border-fog pt-2 text-xs">
                  <span className="text-stone">Total OOH fee: </span>
                  <span className="price-mono font-semibold text-warning">
                    {formatNZD(oohInfo.feeCents)}
                  </span>
                </p>
              )}
            </div>

            <div className="rounded-xl border border-fog bg-white p-3.5">
              <p className="text-xs font-semibold text-ink">Our business hours</p>
              {oohInfo.businessHoursDisplay.length === 0 ? (
                <p className="mt-2 text-xs text-stone">
                  Hours not configured - call us for pickup/return times.
                </p>
              ) : (
                oohInfo.businessHoursDisplay.map((loc) => (
                  <div key={loc.locationName} className="mt-2 first:mt-0">
                    <p className="text-xs font-medium text-stone">{loc.locationName}</p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-stone">
                      {loc.days.map((d) => (
                        <li key={d.label}>
                          <span className="inline-block w-20">{d.label}</span>
                          <span className="price-mono">{d.hours}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-stone">
            To change your dates or times,{" "}
            <a
              href="/contact"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-rust hover:underline"
            >
              contact us
            </a>{" "}
            before your booking is confirmed.
          </p>
        </div>
      )}

      {!hideContinueButton && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const payload = Object.entries(sel).map(([extraId, quantity]) => ({
                  extraId,
                  quantity,
                }));
                const res = await updateExtras(bookingId, payload);
                if (!res.ok) {
                  setError(res.error);
                  return;
                }
                router.push(`/booking/${bookingId}/details`);
              });
            }}
            disabled={pending || saving}
            className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark disabled:opacity-60"
          >
            {pending ? "Saving..." : "Continue"}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rust/30 bg-rust/10 px-3.5 py-2.5 text-xs font-medium text-rust-dark"
        >
          <span aria-hidden="true">✨</span>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

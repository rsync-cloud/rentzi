"use client";

import { parseStringArray } from "@/lib/json-array";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { InsuranceTier } from "@prisma/client";
import { updateInsurance } from "@/app/(customer)/booking/actions";
import { formatNZD } from "@/lib/format";

export function InsuranceForm({
  bookingId,
  tiers,
  initial,
  days,
  hideContinueButton = false,
}: {
  bookingId: string;
  tiers: InsuranceTier[];
  initial: string | null;
  days: number;
  hideContinueButton?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(initial ?? tiers[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!initial && tiers.length > 0) {
      const defaultTier = tiers.find((t) => t.popular) ?? tiers[0];
      if (defaultTier) {
        setSaving(true);
        updateInsurance(bookingId, defaultTier.id).then((res) => {
          setSaving(false);
          if (res.ok) router.refresh();
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pick(id: string) {
    setSelected(id);
    setError(null);
    setSaving(true);
    const res = await updateInsurance(bookingId, id);
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <ul className="grid gap-4 md:grid-cols-3">
        {tiers.map((t) => {
          const active = selected === t.id;
          return (
            <li key={t.id} className="flex">
              <button
                type="button"
                onClick={() => pick(t.id)}
                disabled={saving}
                aria-pressed={active}
                className={`flex h-full w-full flex-col rounded-2xl border p-5 text-left transition-all ${
                  active
                    ? "border-[#0B3048] bg-[#0B3048] text-[#F2F0EA] shadow-md ring-2 ring-[#B9F12F]/60"
                    : "insurance-tier-btn border-fog bg-white text-ink shadow-2xs hover:border-[#008B8B] hover:shadow-sm dark:hover:border-[#B9F12F]"
                } disabled:opacity-60`}
              >
                <div className="flex min-h-[20px] items-center justify-between gap-2">
                  {t.popular ? (
                    <span
                      className={`eyebrow ${
                        active ? "text-[#B9F12F]" : "text-rust"
                      }`}
                    >
                      MOST CHOSEN
                    </span>
                  ) : (
                    <span />
                  )}
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      active
                        ? "border-[#B9F12F] bg-[#B9F12F] text-[#0B3048]"
                        : "border-stone/40 bg-white"
                    }`}
                    aria-hidden="true"
                  >
                    {active && (
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        className="h-3 w-3"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3.5 8.5l3 3 6-6.5"
                        />
                      </svg>
                    )}
                  </span>
                </div>
                <p
                  className={`mt-1.5 font-display text-lg font-semibold ${
                    active ? "text-[#F2F0EA]" : "text-ink"
                  }`}
                >
                  {t.name}
                </p>
                <p
                  className={`mt-2 font-mono text-xl font-semibold tabular-nums ${
                    active ? "text-[#F2F0EA]" : "text-ink"
                  }`}
                >
                  {formatNZD(t.pricePerDay)}
                  <span
                    className={`text-xs font-normal ${
                      active ? "text-[#F2F0EA]/80" : "text-stone"
                    }`}
                  >
                    /day
                  </span>
                </p>
                <p
                  className={`mt-1 text-xs ${
                    active ? "text-[#F2F0EA]/85" : "text-stone"
                  }`}
                >
                  Total {formatNZD(t.pricePerDay * days)} for {days} day
                  {days === 1 ? "" : "s"}
                </p>
                <div
                  className={`mt-3 space-y-0.5 border-t pt-3 text-xs ${
                    active
                      ? "border-[#F2F0EA]/20 text-[#F2F0EA]/85"
                      : "border-fog/80 text-stone"
                  }`}
                >
                  <p>Excess {formatNZD(t.excess)}</p>
                  <p>Bond {formatNZD(t.bond)}</p>
                </div>
                <ul
                  className={`mt-3 space-y-1 text-xs ${
                    active ? "text-[#F2F0EA]/85" : "text-stone"
                  }`}
                >
                  {parseStringArray(t.inclusions).map((i) => (
                    <li key={i}>· {i}</li>
                  ))}
                </ul>
              </button>
            </li>
          );
        })}
      </ul>
      {!hideContinueButton && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!selected) {
                setError("Choose a tier to continue.");
                return;
              }
              setError(null);
              startTransition(async () => {
                const res = await updateInsurance(bookingId, selected);
                if (!res.ok) {
                  setError(res.error);
                  return;
                }
                router.push(`/booking/${bookingId}/details`);
              });
            }}
            disabled={pending || saving}
            className="rounded-full bg-[#0B3048] px-6 py-2.5 text-sm font-semibold text-[#F2F0EA] shadow-2xs transition-colors hover:opacity-95 disabled:opacity-60"
          >
            {pending ? "Saving..." : "Continue"}
          </button>
        </div>
      )}
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

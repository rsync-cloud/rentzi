"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveDiscountRuleAction } from "@/app/(admin)/admin/(shell)/settings/discount-actions";

type Kind = "EarlyBird" | "LastMinute";

type Initial = {
  active: boolean;
  discountType: "Fixed" | "Percent";
  value: number; // cents if Fixed
  maxHoursBefore?: number;
  minDaysAhead?: number;
};

function formatDiscountValue(
  discountType: "Fixed" | "Percent",
  rawValue: number,
  fromCents = false,
): string {
  if (discountType === "Percent") return `${rawValue}\%`; const dollars = fromCents ? rawValue / 100 : rawValue; return `$${dollars.toFixed(2)}`;
}

export function DiscountSettingsForm({
  type,
  initial,
}: {
  type: Kind;
  initial: Initial;
}) {
  const router = useRouter();
  const isLastMinute = type === "LastMinute";
  const displayTitle = isLastMinute ? "Last-Minute Discount" : "Early-Bird Discount";
  const subtitle = isLastMinute ? "Short-notice booking discount" : "Advance booking discount";
  const description = isLastMinute
    ? "Applies when pickup is within the configured hours before booking time (NZ time)."
    : "Applies when pickup is at least the configured days ahead of booking time (NZ time).";

  const [baseline, setBaseline] = useState({
    active: initial.active,
    discountType: initial.discountType,
    valueInput:
      initial.discountType === "Fixed"
        ? (initial.value / 100).toFixed(2)
        : String(initial.value),
    maxHoursBefore: initial.maxHoursBefore ?? 48,
    minDaysAhead: initial.minDaysAhead ?? 30,
  });

  const [expanded, setExpanded] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [active, setActive] = useState(baseline.active);
  const [discountType, setDiscountType] = useState<"Fixed" | "Percent">(baseline.discountType);
  const [valueInput, setValueInput] = useState(baseline.valueInput);
  const [maxHoursBefore, setMaxHoursBefore] = useState(baseline.maxHoursBefore);
  const [minDaysAhead, setMinDaysAhead] = useState(baseline.minDaysAhead);

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const changes = useMemo(() => {
    const out: string[] = [];
    if (active !== baseline.active) {
      out.push(`Status: ${baseline.active ? "Enabled" : "Disabled"} → ${active ? "Enabled" : "Disabled"}`);
    }
    if (discountType !== baseline.discountType) {
      out.push(`Discount type: ${baseline.discountType} →${discountType}`);
    }
    if (valueInput.trim() !== baseline.valueInput.trim()) {
      const before = formatDiscountValue(baseline.discountType, Number(baseline.valueInput) || 0, false);
      const after = formatDiscountValue(discountType, Number(valueInput) || 0, false);
      out.push(`Value: ${before} →${after}`);
    }
    if (isLastMinute && maxHoursBefore !== baseline.maxHoursBefore) {
      out.push(`Max hours before pickup: ${baseline.maxHoursBefore}h → ${maxHoursBefore}h`);
    }
    if (!isLastMinute && minDaysAhead !== baseline.minDaysAhead) {
      out.push(`Min days ahead: ${baseline.minDaysAhead} days → ${minDaysAhead} days`);
    }
    return out;
  }, [active, discountType, valueInput, maxHoursBefore, minDaysAhead, baseline, isLastMinute]);

  const isDirty = changes.length > 0;
  const parsedPreview = Number(valueInput);
  const valuePill =
    Number.isFinite(parsedPreview) && parsedPreview > 0
      ? discountType === "Percent"
        ? `${parsedPreview}\% OFF` : `$${parsedPreview.toFixed(2)} OFF`
      : null;

  function handlePreValidateAndConfirm() {
    setError(null);
    setSaved(false);
    const parsedNum = Number(valueInput);
    if (!Number.isFinite(parsedNum) || parsedNum < 0) {
      setError("Please enter a valid non-negative discount value.");
      return;
    }
    if (discountType === "Percent" && parsedNum > 100) {
      setError("Percentage cannot exceed 100%.");
      return;
    }
    setConfirmOpen(true);
  }

  function handleConfirmedSave() {
    setConfirmOpen(false);
    setError(null);
    setSaved(false);
    const parsedNum = Number(valueInput);
    const numericValue =
      discountType === "Fixed" ? Math.round(parsedNum * 100) : parsedNum;

    startTransition(async () => {
      const res = await saveDiscountRuleAction({
        type,
        active,
        discountType,
        value: numericValue,
        ...(isLastMinute ? { maxHoursBefore } : { minDaysAhead }),
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        const nextValueInput =
          discountType === "Fixed" ? parsedNum.toFixed(2) : String(parsedNum);
        setBaseline({
          active,
          discountType,
          valueInput: nextValueInput,
          maxHoursBefore,
          minDaysAhead,
        });
        setValueInput(nextValueInput);
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        router.refresh();
      }
    });
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition-all ${
        expanded
          ? "border-[#0B3048]/30 bg-white shadow-[0_12px_28px_-12px_rgba(11,48,72,0.18)]"
          : "border-[#0B3048]/15 bg-white shadow-2xs hover:border-[#0B3048]/30"
      }`}
    >
      {/* Collapsible Summary Header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F7F9FB]"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-extrabold text-[#0B3048]">
              {displayTitle}
            </span>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                active
                  ? "bg-[#B9F12F] text-[#0B3048]"
                  : "bg-[#ECEEF3] text-[#0B3048]/60"
              }`}
            >
              {active ? "Enabled" : "Disabled"}
            </span>
            {valuePill && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-[#0B3048] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B9F12F]">
                {valuePill}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-stone">{subtitle}</p>
        </div>

        <svg
          className={`h-4 w-4 shrink-0 text-[#0B3048] transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Expanded Editing Body */}
      {expanded && (
        <div className="space-y-4 border-t border-[#0B3048]/10 bg-[#FAFBFD] p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs text-stone">{description}</p>
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[#0B3048]/15 bg-white px-3 py-1 text-xs font-bold text-[#0B3048]">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-fog accent-[#0B3048]"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                Discount Type
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "Fixed" | "Percent")}
                className="h-11 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/15"
              >
                <option value="Percent">Percent (%)</option>
                <option value="Fixed">Fixed ($ NZD)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                Value ({discountType === "Percent" ? "%" : "NZD"})
              </label>
              <input
                type="number"
                min={0}
                max={discountType === "Percent" ? 100 : undefined}
                step={discountType === "Percent" ? "1" : "0.01"}
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/15"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
              {isLastMinute ? "Max Hours Before Pickup" : "Min Days Ahead"}
            </label>
            {isLastMinute ? (
              <input
                type="number"
                min={1}
                max={240}
                step={1}
                value={maxHoursBefore}
                onChange={(e) => setMaxHoursBefore(Math.max(1, Number(e.target.value) || 1))}
                className="h-11 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/15"
              />
            ) : (
              <input
                type="number"
                min={1}
                max={365}
                step={1}
                value={minDaysAhead}
                onChange={(e) => setMinDaysAhead(Math.max(1, Number(e.target.value) || 1))}
                className="h-11 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/15"
              />
            )}
          </div>

          {error && <p className="text-xs font-semibold text-error">{error}</p>}
          {saved && <p className="text-xs font-semibold text-emerald-700">Saved and live.</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#0B3048]/15 bg-white px-4 text-xs font-bold text-[#0B3048] hover:bg-[#ECEEF3]"
            >
              Collapse
            </button>
            <button
              type="button"
              onClick={handlePreValidateAndConfirm}
              disabled={!isDirty || isPending}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#B9F12F] px-5 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] transition-all hover:bg-[#C7F64B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isPending ? "Saving..." : "Save Discount"}
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B3048]/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#0B3048]">
              Save {displayTitle} ({changes.length})?
            </h3>
            <ul className="space-y-1.5 rounded-xl border border-[#0B3048]/10 bg-[#FAFBFD] p-3.5 text-xs text-[#0B3048]">
              {changes.map((c, idx) => (
                <li key={idx} className="font-medium">
                  • {c}
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="inline-flex h-9 items-center rounded-xl border border-[#0B3048]/15 bg-white px-4 text-xs font-bold text-[#0B3048] hover:bg-[#ECEEF3]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmedSave}
                className="inline-flex h-9 items-center rounded-xl bg-[#B9F12F] px-4 text-xs font-extrabold text-[#0B3048] hover:bg-[#C7F64B]"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

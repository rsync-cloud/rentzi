"use client";

import { useMemo, useState, useTransition } from "react";
import { saveSpecialDiscountAction } from "@/app/(admin)/admin/(shell)/settings/discount-actions";
import type { SpecialDiscountRuleRecord, DayOfWeekScope } from "@/lib/discounts";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

const TYPE_OPTIONS: readonly DropdownOption[] = [
  { value: "Percent", label: "Percent (%)" },
  { value: "Fixed", label: "Fixed ($ NZD)" },
];

const SCOPE_OPTIONS: readonly DropdownOption[] = [
  { value: "both", label: "Both pick-up and return" },
  { value: "pickup", label: "Pick-up only" },
  { value: "return", label: "Return only" },
];

const DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

const DAY_MAP: Record<number, string> = {
  0: "Sun",
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
};

const SCOPE_LABEL: Record<DayOfWeekScope, string> = {
  both: "Both pick-up and return",
  pickup: "Pick-up only",
  return: "Return only",
};

function toTitleCase(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

function formatDays(list: number[]): string {
  const sorted = [...new Set(list)].sort((a, b) => a - b);
  return sorted.length ? sorted.map((d) => DAY_MAP[d]).join(", ") : "None";
}

export function SpecialDiscountForm({
  rule,
  heading,
  description,
}: {
  rule: SpecialDiscountRuleRecord;
  heading: string;
  description: string;
}) {
  const isBookingWindow =
    rule.slotType === "BookingWindow1" || rule.slotType === "BookingWindow2";
  const isPickupSeason =
    rule.slotType === "PickupSeason1" || rule.slotType === "PickupSeason2";
  const isDayOfWeek =
    rule.slotType === "DayOfWeek1" || rule.slotType === "DayOfWeek2";

  const initialValueStr =
    rule.config.type === "Fixed"
      ? (rule.config.value / 100).toFixed(2)
      : String(rule.config.value);

  const [baseline, setBaseline] = useState({
    active: rule.active,
    title: toTitleCase(rule.config.title),
    discountType: rule.config.type,
    valueInput: initialValueStr,
    startDate: rule.config.startDate ?? "",
    endDate: rule.config.endDate ?? "",
    days: [...(rule.config.days ?? [1, 2, 3, 4])].sort((a, b) => a - b),
    scope: (rule.config.scope ?? "both") as DayOfWeekScope,
  });

  const [expanded, setExpanded] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [active, setActive] = useState(baseline.active);
  const [title, setTitle] = useState(baseline.title);
  const [discountType, setDiscountType] = useState<"Fixed" | "Percent">(baseline.discountType);
  const [valueInput, setValueInput] = useState(baseline.valueInput);
  const [startDate, setStartDate] = useState(baseline.startDate);
  const [endDate, setEndDate] = useState(baseline.endDate);
  const [days, setDays] = useState<number[]>(baseline.days);
  const [scope, setScope] = useState<DayOfWeekScope>(baseline.scope);

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const sortedDays = useMemo(() => [...new Set(days)].sort((a, b) => a - b), [days]);

  const changes = useMemo(() => {
    const out: string[] = [];
    const normTitle = toTitleCase(title);
    if (active !== baseline.active) {
      out.push(`Status: ${baseline.active ? "Enabled" : "Disabled"} → ${active ? "Enabled" : "Disabled"}`);
    }
    if (normTitle !== baseline.title) {
      out.push(`Title: "${baseline.title}" → "${normTitle}"`);
    }
    if (discountType !== baseline.discountType) {
      out.push(`Discount type: ${baseline.discountType} → ${discountType}`);
    }
    if (valueInput.trim() !== baseline.valueInput.trim()) {
      const before = baseline.discountType === "Percent" ? `${baseline.valueInput}%` : `$${baseline.valueInput}`;
      const after = discountType === "Percent" ? `${valueInput}%` : `$${valueInput}`;
      out.push(`Value: ${before} → ${after}`);
    }
    if (isBookingWindow || isPickupSeason) {
      if (startDate !== baseline.startDate) {
        out.push(`Start date: ${baseline.startDate || "Not set"} → ${startDate || "Not set"}`);
      }
      if (endDate !== baseline.endDate) {
        out.push(`End date: ${baseline.endDate || "Not set"} → ${endDate || "Not set"}`);
      }
    }
    if (isDayOfWeek) {
      if (sortedDays.join(",") !== baseline.days.join(",")) {
        out.push(`Days: ${formatDays(baseline.days)} → ${formatDays(sortedDays)}`);
      }
      if (scope !== baseline.scope) {
        out.push(`Applies to: ${SCOPE_LABEL[baseline.scope]} → ${SCOPE_LABEL[scope]}`);
      }
    }
    return out;
  }, [
    active,
    title,
    discountType,
    valueInput,
    startDate,
    endDate,
    sortedDays,
    scope,
    baseline,
    isBookingWindow,
    isPickupSeason,
    isDayOfWeek,
  ]);

  const isDirty = changes.length > 0;
  const displayTitle = toTitleCase(title) || toTitleCase(heading);
  const parsedPreview = Number(valueInput);
  const valuePill =
    Number.isFinite(parsedPreview) && parsedPreview > 0
      ? discountType === "Percent"
        ? `${parsedPreview}% OFF`
        : `$${parsedPreview.toFixed(2)} OFF`
      : null;

  function toggleDay(dayVal: number) {
    setDays((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal],
    );
  }

  function handlePreValidateAndConfirm() {
    setError(null);
    setSaved(false);

    const normalizedTitle = toTitleCase(title);
    if (!normalizedTitle) {
      setError("Title is required.");
      return;
    }
    const parsedNum = Number(valueInput);
    if (!Number.isFinite(parsedNum) || parsedNum < 0) {
      setError("Please enter a valid non-negative discount value.");
      return;
    }
    if (discountType === "Percent" && parsedNum > 100) {
      setError("Percentage cannot exceed 100%.");
      return;
    }
    setTitle(normalizedTitle);
    setConfirmOpen(true);
  }

  function handleConfirmedSave() {
    setConfirmOpen(false);
    setError(null);
    setSaved(false);

    const normalizedTitle = toTitleCase(title);
    const parsedNum = Number(valueInput);
    const numericValue =
      discountType === "Fixed" ? Math.round(parsedNum * 100) : parsedNum;

    startTransition(async () => {
      const res = await saveSpecialDiscountAction({
        slotType: rule.slotType,
        active,
        title: normalizedTitle,
        discountType,
        value: numericValue,
        ...(isBookingWindow || isPickupSeason ? { startDate, endDate } : {}),
        ...(isDayOfWeek ? { days: sortedDays, scope } : {}),
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        setBaseline({
          active,
          title: normalizedTitle,
          discountType,
          valueInput: discountType === "Fixed" ? parsedNum.toFixed(2) : String(parsedNum),
          startDate,
          endDate,
          days: sortedDays,
          scope,
        });
        setValueInput(discountType === "Fixed" ? parsedNum.toFixed(2) : String(parsedNum));
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    });
  }

  return (
    <div
      className={`${expanded ? "overflow-visible" : "overflow-hidden"} rounded-2xl border transition-all ${
        expanded
          ? "border-[#0B3048]/30 bg-white shadow-[0_12px_28px_-12px_rgba(11,48,72,0.18)]"
          : "border-[#0B3048]/15 bg-white hover:border-[#0B3048]/30"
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
          <p className="truncate text-xs text-stone">{heading}</p>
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
                className="h-3.5 w-3.5 rounded border-[#0B3048]/15 accent-[#0B3048]"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
              Title / Heading (Auto-Capitalized)
            </label>
            <input
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setTitle((t) => toTitleCase(t))}
              placeholder="e.g. Holiday Special"
              className="h-11 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3.5 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/15"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                Discount Type
              </label>
              <CustomDropdown
                size="sm"
                value={discountType}
                onChange={(val) => setDiscountType(val as "Fixed" | "Percent")}
                options={TYPE_OPTIONS}
                ariaLabel="Discount type"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                Value ({discountType === "Percent" ? "%" : "NZD"})
              </label>
              <div className="flex h-11 w-full items-center overflow-hidden rounded-xl border border-[#0B3048]/15 bg-white focus-within:border-[#0B3048] focus-within:ring-2 focus-within:ring-[#0B3048]/15">
                <button
                  type="button"
                  aria-label="Decrease value"
                  onClick={() => {
                    const step = discountType === "Percent" ? 1 : 5;
                    const cur = Number(valueInput) || 0;
                    const next = Math.max(0, cur - step);
                    setValueInput(discountType === "Fixed" ? next.toFixed(2) : String(next));
                  }}
                  className="flex h-full w-10 shrink-0 items-center justify-center border-r border-[#0B3048]/10 text-sm font-bold text-[#0B3048] transition-colors hover:bg-[#FAFBFD]"
                >
                  −
                </button>
                <input
                  type="number"
                  min={0}
                  max={discountType === "Percent" ? 100 : undefined}
                  step={discountType === "Percent" ? "1" : "0.01"}
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  className="h-full w-full min-w-0 bg-transparent px-2 text-center text-xs font-bold text-[#0B3048] focus:outline-none price-mono"
                />
                <button
                  type="button"
                  aria-label="Increase value"
                  onClick={() => {
                    const step = discountType === "Percent" ? 1 : 5;
                    const cur = Number(valueInput) || 0;
                    const raw = cur + step;
                    const next = discountType === "Percent" ? Math.min(100, raw) : raw;
                    setValueInput(discountType === "Fixed" ? next.toFixed(2) : String(next));
                  }}
                  className="flex h-full w-10 shrink-0 items-center justify-center border-l border-[#0B3048]/10 text-sm font-bold text-[#0B3048] transition-colors hover:bg-[#FAFBFD]"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {(isBookingWindow || isPickupSeason) && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/15"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#0B3048]/15 bg-white px-3 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]/15"
                />
              </div>
            </div>
          )}

          {isDayOfWeek && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                  Applicable Days
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map((d) => {
                    const selected = days.includes(d.value);
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => toggleDay(d.value)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                          selected
                            ? "bg-[#0B3048] text-[#B9F12F]"
                            : "border border-[#0B3048]/15 bg-white text-[#0B3048]/70 hover:border-[#0B3048] hover:text-[#0B3048]"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]/75">
                  Applies To
                </label>
                <CustomDropdown
                size="sm"
                  value={scope}
                  onChange={(val) => setScope(val as DayOfWeekScope)}
                  options={SCOPE_OPTIONS}
                  ariaLabel="Applies to"
                />
              </div>
            </div>
          )}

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
            <ul className="space-y-1.5 rounded-xl bg-[#FAFBFD] p-3.5 text-xs text-[#0B3048] border border-[#0B3048]/10">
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

"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function parseIso(iso?: string): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const maxDay = daysInMonth(year, month);
  if (day > maxDay) return null;
  return { year, month, day };
}

function toIso(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function formatDisplayDate(iso?: string, placeholder = "Select date"): string {
  const p = parseIso(iso);
  if (!p) return placeholder;
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day));
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function mondayOffset(year: number, month: number): number {
  const dow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return (dow + 6) % 7;
}

function CalendarHeader({
  viewYear,
  viewMonth,
  minIso,
  maxIso,
  quickMonthYear = false,
  pickerOpen = false,
  onTogglePicker,
  onChangeMonth,
}: {
  viewYear: number;
  viewMonth: number;
  minIso?: string;
  maxIso?: string;
  quickMonthYear?: boolean;
  pickerOpen?: boolean;
  onTogglePicker?: () => void;
  onChangeMonth: (year: number, month: number) => void;
}) {
  function isMonthDisabled(y: number, m: number): boolean {
    const lastDayIso = toIso(y, m, daysInMonth(y, m));
    const firstDayIso = toIso(y, m, 1);
    if (minIso && lastDayIso < minIso) return true;
    if (maxIso && firstDayIso > maxIso) return true;
    return false;
  }

  function stepMonth(delta: number) {
    let m = viewMonth + delta;
    let y = viewYear;
    while (m < 1) {
      m += 12;
      y -= 1;
    }
    while (m > 12) {
      m -= 12;
      y += 1;
    }
    if (!isMonthDisabled(y, m)) {
      onChangeMonth(y, m);
    }
  }

  const canPrev = !isMonthDisabled(
    viewMonth === 1 ? viewYear - 1 : viewYear,
    viewMonth === 1 ? 12 : viewMonth - 1,
  );
  const canNext = !isMonthDisabled(
    viewMonth === 12 ? viewYear + 1 : viewYear,
    viewMonth === 12 ? 1 : viewMonth + 1,
  );

  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <button
        type="button"
        disabled={!canPrev}
        onClick={() => stepMonth(-1)}
        aria-label="Previous month"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#0B3048]/15 bg-[#ECEEF3] text-sm font-bold text-[#0B3048] transition-colors hover:bg-[#0B3048] hover:text-[#B9F12F] disabled:opacity-35 dark:border-white/15 dark:bg-[#10344D] dark:text-[#F2F0EA] dark:hover:bg-[#B9F12F] dark:hover:text-[#071E2E]"
      >
        &lsaquo;
      </button>

      {quickMonthYear ? (
        <button
          type="button"
          onClick={onTogglePicker}
          aria-expanded={pickerOpen}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#0B3048]/15 bg-[#ECEEF3] px-3 text-xs font-bold tracking-wide text-[#0B3048] transition-colors hover:border-[#0B3048] hover:bg-[#0B3048] hover:text-[#B9F12F] dark:border-white/15 dark:bg-[#10344D] dark:text-[#F2F0EA] dark:hover:border-[#B9F12F] dark:hover:bg-[#B9F12F] dark:hover:text-[#071E2E]"
        >
          <span>
            {MONTHS[viewMonth - 1]} {viewYear}
          </span>
          <span aria-hidden="true" className="text-[10px] opacity-80">
            {pickerOpen ? "▴" : "▾"}
          </span>
        </button>
      ) : (
        <span className="text-xs font-bold tracking-wide text-[#0B3048] dark:text-[#F2F0EA]">
          {MONTHS[viewMonth - 1]} {viewYear}
        </span>
      )}

      <button
        type="button"
        disabled={!canNext}
        onClick={() => stepMonth(1)}
        aria-label="Next month"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#0B3048]/15 bg-[#ECEEF3] text-sm font-bold text-[#0B3048] transition-colors hover:bg-[#0B3048] hover:text-[#B9F12F] disabled:opacity-35 dark:border-white/15 dark:bg-[#10344D] dark:text-[#F2F0EA] dark:hover:bg-[#B9F12F] dark:hover:text-[#071E2E]"
      >
        &rsaquo;
      </button>
    </div>
  );
}

export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  ariaLabel = "Date",
  placeholder = "Select date",
  fallbackViewIso,
  rangeStartIso,
  mode = "pickup",
  align = "left",
  quickMonthYear = false,
  allowManualInput = false,
}: {
  id?: string;
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  ariaLabel?: string;
  placeholder?: string;
  fallbackViewIso?: string;
  rangeStartIso?: string;
  mode?: "pickup" | "return" | "dob";
  align?: "left" | "right";
  quickMonthYear?: boolean;
  allowManualInput?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [manualText, setManualText] = useState(value ?? "");
  useEffect(() => { setManualText(value ?? ""); }, [value]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const parsed = parseIso(value);
  const anchor =
    parsed ??
    parseIso(fallbackViewIso) ??
    (mode === "dob" ? { year: 1995, month: 1, day: 1 } : parseIso(min) ?? { year: 2026, month: 12, day: 11 });
  const [viewYear, setViewYear] = useState(anchor.year);
  const [viewMonth, setViewMonth] = useState(anchor.month);

  useEffect(() => {
    const viewAnchor = parseIso(value) ?? parseIso(fallbackViewIso);
    if (viewAnchor) {
      setViewYear(viewAnchor.year);
      setViewMonth(viewAnchor.month);
    }
  }, [value, fallbackViewIso]);

  useEffect(() => {
    if (!open) {
      setPickerOpen(false);
      return;
    }
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cells = useMemo(() => {
    const offset = mondayOffset(viewYear, viewMonth);
    const total = daysInMonth(viewYear, viewMonth);
    const out: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < offset; i++) out.push({ iso: null, day: null });
    for (let d = 1; d <= total; d++) out.push({ iso: toIso(viewYear, viewMonth, d), day: d });
    return out;
  }, [viewYear, viewMonth]);

  function isDisabled(iso: string): boolean {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  }

  const todayIso = getTodayIso();
  const canSelectToday = !isDisabled(todayIso);

  function handleSelectToday() {
    const todayParsed = parseIso(todayIso);
    if (todayParsed) {
      setViewYear(todayParsed.year);
      setViewMonth(todayParsed.month);
    }
    if (canSelectToday) {
      onChange(todayIso);
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className="relative w-full min-w-0 space-y-1.5">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`neu-picker-trigger flex h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#0B3048]/30 ${
          open
            ? "border-[#0B3048] bg-white text-[#0B3048] shadow-md"
            : "border-[#0B3048]/15 bg-white/95 text-[#0B3048] hover:border-[#0B3048] hover:bg-white"
        }`}
      >
        <span
          className={`price-mono truncate font-semibold ${
            value ? "text-[#0B3048]" : "font-sans font-normal text-[#0B3048]/70"
          }`}
        >
          {formatDisplayDate(value, placeholder)}
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          className="h-4 w-4 shrink-0 text-[#0F1217]/75 dark:text-slate-200"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6.75 3v2.25M13.25 3v2.25M3.75 7.75h12.5M4.5 5.25h11a1.5 1.5 0 011.5 1.5v9a1.5 1.5 0 01-1.5 1.5h-11a1.5 1.5 0 01-1.5-1.5v-9a1.5 1.5 0 011.5-1.5z"
          />
        </svg>
      </button>

      {allowManualInput && (<input type="text" inputMode="numeric" placeholder="YYYY-MM-DD" value={manualText} onChange={(e) => { setManualText(e.target.value); const t = e.target.value.trim(); if (!t) onChange(""); else if (parseIso(t) && !isDisabled(t)) onChange(t); }} aria-label={`${ariaLabel} (manual YYYY-MM-DD)`} className="w-full rounded-xl border border-fog bg-white px-3.5 py-2 text-xs font-mono text-ink" />)}{open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className={`absolute top-full z-[60] mt-2 w-[292px] rounded-2xl border border-[#0B3048]/15 bg-white p-3.5 text-[#0B3048] shadow-2xl dark:border-[#B9F12F]/35 dark:bg-[#0B2538] dark:text-[#F2F0EA] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <CalendarHeader
            viewYear={viewYear}
            viewMonth={viewMonth}
            minIso={min}
            maxIso={max}
            quickMonthYear={quickMonthYear}
            pickerOpen={pickerOpen}
            onTogglePicker={() => setPickerOpen((p) => !p)}
            onChangeMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
          />

          {quickMonthYear && pickerOpen && (() => {
            const nowYear = new Date().getFullYear();
            const parsedMin = parseIso(min);
            const parsedMax = parseIso(max);
            const isDobMode = mode === "dob";
            const minY = parsedMin?.year ?? (isDobMode ? 1926 : nowYear - 5);
            const maxY =
              parsedMax?.year ??
              (isDobMode ? nowYear - 20 : Math.max(minY + 15, nowYear + 15));
            const startY = Math.max(minY, maxY);
            const endY = Math.min(minY, maxY);
            const years: number[] = [];
            if (isDobMode) {
              for (let y = startY; y >= endY; y--) {
                years.push(y);
              }
            } else {
              for (let y = endY; y <= startY; y++) {
                years.push(y);
              }
            }
            const selectedYearValue = years.includes(viewYear)
              ? viewYear
              : (years[0] ?? viewYear);

            function isYearAndMonthDisabled(y: number, m: number): boolean {
              const lastDayIso = toIso(y, m, daysInMonth(y, m));
              const firstDayIso = toIso(y, m, 1);
              if (min && lastDayIso < min) return true;
              if (max && firstDayIso > max) return true;
              return false;
            }

            function jumpToYear(nextY: number) {
              setViewYear(nextY);
              if (isYearAndMonthDisabled(nextY, viewMonth)) {
                const monthOrder = isDobMode
                  ? Array.from({ length: 12 }, (_, idx) => 12 - idx)
                  : Array.from({ length: 12 }, (_, idx) => idx + 1);
                for (const m of monthOrder) {
                  if (!isYearAndMonthDisabled(nextY, m)) {
                    setViewMonth(m);
                    break;
                  }
                }
              }
            }

            const presets = isDobMode
              ? [1970, 1985, 1995, startY]
              : [nowYear + 1, nowYear + 3, nowYear + 5, nowYear + 10];

            return (
              <div className="mb-3 rounded-xl border border-[#0B3048]/15 bg-[#ECEEF3]/80 p-2.5 dark:border-white/15 dark:bg-[#071E2E]/90">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor={`${id ?? "dob"}-jump-month`}
                      className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone dark:text-slate-300"
                    >
                      Month
                    </label>
                    <select
                      id={`${id ?? "dob"}-jump-month`}
                      value={viewMonth}
                      onChange={(e) => {
                        const m = Number(e.target.value);
                        if (!isYearAndMonthDisabled(selectedYearValue, m)) {
                          setViewMonth(m);
                        }
                      }}
                      className="h-8 w-full rounded-lg border border-[#0B3048]/20 bg-white px-2 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none dark:border-white/15 dark:bg-[#0D324B] dark:text-[#F2F0EA]"
                    >
                      {MONTHS.map((mName, idx) => {
                        const mNum = idx + 1;
                        const disabledM = isYearAndMonthDisabled(selectedYearValue, mNum);
                        return (
                          <option key={mName} value={mNum} disabled={disabledM}>
                            {mName}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${id ?? "dob"}-jump-year`}
                      className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone dark:text-slate-300"
                    >
                      Year
                    </label>
                    <select
                      id={`${id ?? "dob"}-jump-year`}
                      value={selectedYearValue}
                      onChange={(e) => jumpToYear(Number(e.target.value))}
                      className="h-8 w-full rounded-lg border border-[#0B3048]/20 bg-white px-2 text-xs font-semibold text-[#0B3048] focus:border-[#0B3048] focus:outline-none dark:border-white/15 dark:bg-[#0D324B] dark:text-[#F2F0EA]"
                    >
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#0B3048]/10 pt-2 dark:border-white/10">
                  <div className="flex flex-wrap gap-1">
                    {presets.map((presetY) => {
                      if (!years.includes(presetY)) return null;
                      const activePreset = selectedYearValue === presetY;
                      return (
                        <button
                          key={presetY}
                          type="button"
                          onClick={() => jumpToYear(presetY)}
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition-colors ${
                            activePreset
                              ? "bg-[#0B3048] text-[#B9F12F] dark:bg-[#B9F12F] dark:text-[#071E2E]"
                              : "bg-white/90 text-[#0B3048] hover:bg-[#0B3048] hover:text-[#B9F12F] dark:bg-[#10344D] dark:text-[#F2F0EA] dark:hover:bg-[#B9F12F] dark:hover:text-[#071E2E]"
                          }`}
                        >
                          {isDobMode ? `${presetY}s` : String(presetY)}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    className="rounded-md px-2 py-0.5 text-[10px] font-bold text-[#0B3048] underline-offset-2 hover:underline dark:text-[#B9F12F]"
                  >
                    Done
                  </button>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-stone dark:text-slate-300">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
            {cells.map((cell, i) => {
              if (!cell.iso || cell.day === null) {
                return <div key={`empty-${i}`} className="h-8" />;
              }
              const disabled = isDisabled(cell.iso);
              const selected = value === cell.iso;
              const isToday = cell.iso === todayIso;
              const inRange =
                mode === "return" && rangeStartIso && value && cell.iso > rangeStartIso && cell.iso < value;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(cell.iso!);
                    setOpen(false);
                  }}
                  className={`price-mono h-8 rounded-lg font-semibold transition-colors ${
                    disabled
                      ? "cursor-not-allowed text-[#0F1217]/25 line-through dark:text-white/20"
                      : selected
                        ? "bg-[#0B3048] font-bold text-[#B9F12F] dark:bg-[#B9F12F] dark:text-[#071E2E]"
                        : inRange
                          ? "bg-[#B9F12F]/35 text-[#0B3048] dark:bg-[#B9F12F]/25 dark:text-[#B9F12F]"
                          : isToday
                            ? "ring-1 ring-[#0B3048]/40 text-[#0B3048] hover:bg-[#ECEEF3] dark:ring-[#B9F12F]/60 dark:text-[#F2F0EA] dark:hover:bg-[#143D59]"
                            : "text-[#0B3048] hover:bg-[#ECEEF3] dark:text-[#F2F0EA] dark:hover:bg-[#143D59]"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#0F1217]/10 pt-2.5 dark:border-white/10">
            <button
              type="button"
              disabled={!canSelectToday}
              onClick={handleSelectToday}
              className="inline-flex h-7 items-center rounded-lg bg-[#0B3048] px-3 text-[11px] font-bold text-[#B9F12F] transition-colors hover:bg-[#072234] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#B9F12F] dark:text-[#071E2E] dark:hover:bg-[#C7F64B]"
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-7 items-center rounded-lg px-2.5 text-[11px] font-semibold text-stone transition-colors hover:bg-bone hover:text-[#0F1217] dark:text-slate-300 dark:hover:bg-[#232A38] dark:hover:text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

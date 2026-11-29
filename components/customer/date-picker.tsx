"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

function parseISO(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

function formatISO(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
    d.getUTCDate(),
  ).padStart(2, "0")}`;
}

function addDaysISO(iso: string, days: number): string {
  const dt = parseISO(iso);
  if (!dt) return iso;
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatISO(dt);
}

function diffDays(startIso: string, endIso: string): number | null {
  const a = parseISO(startIso);
  const b = parseISO(endIso);
  if (!a || !b) return null;
  const diff = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  return diff >= 0 ? diff : null;
}

function formatDisplay(iso: string): string {
  const d = parseISO(iso);
  if (!d) return "";
  return d.toLocaleDateString("en-NZ", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function todayNz(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function monthYearLabel(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-NZ", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}

function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(Date.UTC(year, month, 1));
  const startDow = first.getUTCDay();
  const mondayOffset = (startDow + 6) % 7;
  const start = new Date(Date.UTC(year, month, 1 - mondayOffset));
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    days.push(
      new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i)),
    );
  }
  return days;
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  id,
  ariaLabel,
  placeholder = "Select date",
  fallbackViewIso,
  rangeStartIso,
  mode = "pickup",
  align = "left",
}: {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  id?: string;
  ariaLabel: string;
  placeholder?: string;
  fallbackViewIso?: string;
  rangeStartIso?: string;
  mode?: "pickup" | "return" | "dob";
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const [view, setView] = useState<{ year: number; month: number }>(() => {
    const base = value
      ? parseISO(value)
      : fallbackViewIso
        ? parseISO(fallbackViewIso)
        : parseISO(todayNz());
    if (base) return { year: base.getUTCFullYear(), month: base.getUTCMonth() };
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (popRef.current?.contains(t)) return;
      if (triggerRef.current?.contains(t)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const base = value
      ? parseISO(value)
      : fallbackViewIso
        ? parseISO(fallbackViewIso)
        : parseISO(todayNz());
    if (base) setView({ year: base.getUTCFullYear(), month: base.getUTCMonth() });
  }, [open, value, fallbackViewIso]);

  const todayIso = todayNz();
  const grid = useMemo(
    () => buildMonthGrid(view.year, view.month),
    [view.year, view.month],
  );

  function isDisabled(dayIso: string): boolean {
    if (min && dayIso < min) return true;
    if (max && dayIso > max) return true;
    return false;
  }

  function isOtherMonth(d: Date): boolean {
    return d.getUTCMonth() !== view.month;
  }

  function selectDay(dayIso: string) {
    if (isDisabled(dayIso)) return;
    onChange(dayIso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  const minParsed = min ? parseISO(min) : null;
  const canPrevMonth =
    !minParsed ||
    view.year > minParsed.getUTCFullYear() ||
    (view.year === minParsed.getUTCFullYear() && view.month > minParsed.getUTCMonth());

  function prevMonth() {
    if (!canPrevMonth) return;
    setView((v) => {
      const m = v.month - 1;
      if (m < 0) return { year: v.year - 1, month: 11 };
      return { year: v.year, month: m };
    });
  }

  function nextMonth() {
    setView((v) => {
      const m = v.month + 1;
      if (m > 11) return { year: v.year + 1, month: 0 };
      return { year: v.year, month: m };
    });
  }

  // Smart quick picks
  const quickPicks = useMemo(() => {
    if (mode === "return") {
      const base = rangeStartIso || min || todayIso;
      return [
        { label: "+1 day", iso: addDaysISO(base, 1) },
        { label: "+3 days", iso: addDaysISO(base, 3) },
        { label: "+7 days", iso: addDaysISO(base, 7) },
      ].filter((q) => !isDisabled(q.iso));
    }

    // Pickup quick picks: Today, Tomorrow, Next Friday
    const todayDate = parseISO(todayIso)!;
    const dow = todayDate.getUTCDay(); // 0=Sun..6=Sat
    const daysToFri = dow <= 5 ? 5 - dow : 6;
    const fridayIso = addDaysISO(todayIso, daysToFri === 0 ? 7 : daysToFri);

    return [
      { label: "Today", iso: todayIso },
      { label: "Tomorrow", iso: addDaysISO(todayIso, 1) },
      { label: "Next Fri", iso: fridayIso },
    ].filter((q) => !isDisabled(q.iso));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, rangeStartIso, min, max, todayIso]);

  const tripDays =
    mode === "return" && rangeStartIso && value ? diffDays(rangeStartIso, value) : null;

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-rust/30 ${
          open
            ? "border-rust bg-white shadow-xs"
            : "border-fog bg-bone hover:border-stone/60"
        }`}
      >
        <span className={value ? "font-medium text-ink" : "text-stone"}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          className={`h-4 w-4 shrink-0 transition-colors ${value ? "text-rust" : "text-stone"}`}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
          />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={popRef}
            role="dialog"
            aria-label={ariaLabel}
            initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.2, 0.7, 0.2, 1] }}
            className={`absolute top-full z-50 mt-2 w-[296px] rounded-2xl border border-fog bg-white p-3.5 shadow-xl ${
              align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"
            }`}
          >
            {/* Header & Smart Quick Chips */}
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-fog/80 pb-2.5">
              <div className="flex flex-wrap items-center gap-1">
                {quickPicks.map((qp) => {
                  const isActive = value === qp.iso;
                  return (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => selectDay(qp.iso)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        isActive
                          ? "bg-rust text-white"
                          : "bg-bone text-ink hover:bg-bush hover:text-bone"
                      }`}
                    >
                      {qp.label}
                    </button>
                  );
                })}
              </div>
              {tripDays !== null && tripDays > 0 && (
                <span className="price-mono shrink-0 rounded-full bg-bush/10 px-2 py-0.5 text-[10px] font-semibold text-bush">
                  {tripDays}d
                </span>
              )}
            </div>

            {/* Month Navigation */}
            <div className="mb-2.5 flex items-center justify-between px-0.5">
              <button
                type="button"
                onClick={prevMonth}
                disabled={!canPrevMonth}
                aria-label="Previous month"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-fog text-ink transition-colors hover:border-stone disabled:cursor-not-allowed disabled:opacity-30"
              >
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 12L6 8l4-4" />
                </svg>
              </button>
              <p className="font-display text-sm font-semibold text-ink">
                {monthYearLabel(view.year, view.month)}
              </p>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-fog text-ink transition-colors hover:border-stone"
              >
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 4l4 4-4 4" />
                </svg>
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 text-center text-[10px] font-semibold uppercase tracking-wider text-stone">
              {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="mt-0.5 grid grid-cols-7 gap-y-0.5 text-center tabular-nums">
              {grid.map((d, i) => {
                const iso = formatISO(d);
                const disabled = isDisabled(iso);
                const other = isOtherMonth(d);
                const selected = iso === value;
                const isStart = Boolean(rangeStartIso && iso === rangeStartIso);
                const inRange = Boolean(
                  rangeStartIso &&
                    value &&
                    iso > rangeStartIso &&
                    iso < value,
                );
                const isToday = iso === todayIso;

                return (
                  <div
                    key={i}
                    className={`flex items-center justify-center py-0.5 ${
                      inRange ? "bg-rust/10" : ""
                    } ${isStart && value && value > rangeStartIso! ? "rounded-l-full bg-rust/10" : ""} ${
                      selected && rangeStartIso && value > rangeStartIso ? "rounded-r-full bg-rust/10" : ""
                    }`}
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => selectDay(iso)}
                      aria-label={d.toLocaleDateString("en-NZ", {
                        timeZone: "UTC",
                        dateStyle: "full",
                      })}
                      aria-pressed={selected}
                      className={[
                        "flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-all",
                        selected && "bg-rust font-semibold text-white shadow-xs",
                        !selected && isStart && "bg-bush font-semibold text-bone",
                        !selected && !isStart && isToday && "border border-rust font-semibold text-rust",
                        !selected && !isStart && !isToday && !other && !disabled && "text-ink hover:bg-bone",
                        other && !selected && !isStart && "text-stone/40",
                        disabled && "cursor-not-allowed text-stone/25 line-through",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {d.getUTCDate()}
                    </button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

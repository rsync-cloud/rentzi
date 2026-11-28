"use client";

import { useEffect, useMemo, useRef, useState } from "react";

// ── date helpers ─────────────────────────────────────────────
// All dates treated as UTC midnight for "calendar day" math. Display
// uses timeZone: "UTC" so the wall date never shifts.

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

function formatDisplay(iso: string): string {
  const d = parseISO(iso);
  if (!d) return "";
  return d.toLocaleDateString("en-NZ", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function todayNz(): string {
  const now = new Date();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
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
  const startDow = first.getUTCDay(); // 0=Sun
  const mondayOffset = (startDow + 6) % 7; // Mon=0..Sun=6
  const start = new Date(Date.UTC(year, month, 1 - mondayOffset));
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    days.push(
      new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i)),
    );
  }
  return days;
}

// ── component ────────────────────────────────────────────────

export function DatePicker({
  value,
  onChange,
  min,
  max,
  id,
  ariaLabel,
  placeholder = "Select date",
  fallbackViewIso,
}: {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  id?: string;
  ariaLabel: string;
  placeholder?: string;
  fallbackViewIso?: string;
}) {
  const [open, setOpen] = useState(false);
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

  // Close on outside click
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

  // Close on Escape; return focus to trigger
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

  // Sync view to selection when opening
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
    onChange(dayIso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function prevMonth() {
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
        className="flex w-full items-center justify-between rounded-sm border border-fog bg-bone px-3 py-2 text-left text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
      >
        <span className={value ? "text-ink" : "text-stone"}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="h-4 w-4 text-stone"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
          />
        </svg>
      </button>

      {open && (
        <div
          ref={popRef}
          role="dialog"
          aria-label={ariaLabel}
          className="absolute left-0 z-50 mt-1 w-[280px] rounded-sm border border-fog bg-white p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="rounded-sm border border-fog px-2 py-1 text-xs text-ink hover:border-stone"
            >
              {"<"}
            </button>
            <p className="text-sm font-medium text-ink">
              {monthYearLabel(view.year, view.month)}
            </p>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="rounded-sm border border-fog px-2 py-1 text-xs text-ink hover:border-stone"
            >
              {">"}
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0 text-center text-[11px] font-medium uppercase tracking-wide text-stone">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <div key={i} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0 text-center">
            {grid.map((d, i) => {
              const iso = formatISO(d);
              const disabled = isDisabled(iso);
              const other = isOtherMonth(d);
              const selected = iso === value;
              const isToday = iso === todayIso;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={disabled}
                  onClick={() => selectDay(iso)}
                  aria-label={d.toLocaleDateString("en-NZ", {
                    timeZone: "UTC",
                    dateStyle: "full",
                  })}
                  aria-pressed={selected}
                  className={[
                    "mx-auto my-0.5 flex h-8 w-8 items-center justify-center rounded-sm text-xs",
                    selected && "bg-rust text-white",
                    !selected && isToday && "border border-rust text-rust",
                    !selected && !isToday && !other && "text-ink hover:bg-bone",
                    other && !selected && "text-stone/50",
                    disabled && "cursor-not-allowed text-stone/30 line-through",
                  ].filter(Boolean).join(" ")}
                >
                  {d.getUTCDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-fog pt-2 text-xs">
            <button
              type="button"
              onClick={() => selectDay(todayIso)}
              disabled={isDisabled(todayIso)}
              className="text-rust hover:underline disabled:cursor-not-allowed disabled:text-stone/40 disabled:no-underline"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className="text-stone hover:text-ink"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

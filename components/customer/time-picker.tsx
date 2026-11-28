"use client";

import { useEffect, useRef, useState } from "react";

// ── time helpers ─────────────────────────────────────────────

function to12h(t: string): { h: number; m: number; ampm: "AM" | "PM" } {
  const [hh, mm] = t.split(":").map(Number);
  const ampm: "AM" | "PM" = hh < 12 ? "AM" : "PM";
  let h = hh % 12;
  if (h === 0) h = 12;
  return { h, m: mm, ampm };
}

function formatDisplay(t: string): string {
  if (!/^\d{2}:\d{2}$/.test(t)) return "";
  const { h, m, ampm } = to12h(t);
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

function generateSlots(min: string, max: string): string[] {
  const [minH, minM] = min.split(":").map(Number);
  const [maxH, maxM] = max.split(":").map(Number);
  const startMin = minH * 60 + minM;
  const endMin = maxH * 60 + maxM;
  if (startMin > endMin) return [];
  const slots: string[] = [];
  for (let m = startMin; m <= endMin; m += 15) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
  }
  return slots;
}

// ── component ────────────────────────────────────────────────

export function TimePicker({
  value,
  onChange,
  min = "00:00",
  max = "23:45",
  id,
  ariaLabel,
  placeholder = "Select time",
}: {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  id?: string;
  ariaLabel: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (popRef.current?.contains(t)) return;
      if (triggerRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Scroll selected slot into view when opening
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector('[data-selected="true"]');
    if (el instanceof HTMLElement) el.scrollIntoView({ block: "nearest" });
  }, [open]);

  const slots = generateSlots(min, max);

  function select(t: string) {
    onChange(t);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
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
            d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </button>

      {open && (
        <div
          ref={popRef}
          className="absolute left-0 z-50 mt-1 w-full min-w-[140px] rounded-sm border border-fog bg-white shadow-lg"
        >
          <ul
            ref={listRef}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-64 overflow-y-auto py-1"
          >
            {slots.length === 0 && (
              <li className="px-3 py-2 text-xs text-stone">No time slots available.</li>
            )}
            {slots.map((t) => {
              const selected = t === value;
              return (
                <li key={t}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-selected={selected ? "true" : undefined}
                    onClick={() => select(t)}
                    className={`w-full px-3 py-1.5 text-left text-sm ${
                      selected ? "bg-rust text-white" : "text-ink hover:bg-bone"
                    }`}
                  >
                    {formatDisplay(t)}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

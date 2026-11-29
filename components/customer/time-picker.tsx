"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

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

export function TimePicker({
  value,
  onChange,
  min = "00:00",
  max = "23:45",
  id,
  ariaLabel,
  placeholder = "Select time",
  align = "left",
}: {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  id?: string;
  ariaLabel: string;
  placeholder?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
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
        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm tabular-nums transition-all focus:outline-none focus:ring-2 focus:ring-rust/30 ${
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
            d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={popRef}
            initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.2, 0.7, 0.2, 1] }}
            className={`absolute top-full z-50 mt-2 w-full min-w-[148px] overflow-hidden rounded-2xl border border-fog bg-white p-1.5 shadow-xl ${
              align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"
            }`}
          >
            <ul
              ref={listRef}
              role="listbox"
              aria-label={ariaLabel}
              className="max-h-60 space-y-0.5 overflow-y-auto tabular-nums"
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
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                        selected
                          ? "bg-rust font-semibold text-white"
                          : "text-ink hover:bg-bone"
                      }`}
                    >
                      <span>{formatDisplay(t)}</span>
                      {selected && <span aria-hidden="true">&#10003;</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";

function buildSlots(minTime: string, maxTime: string): string[] {
  const [minH, minM] = minTime.split(":").map(Number);
  const [maxH, maxM] = maxTime.split(":").map(Number);
  const startMins = (Number.isFinite(minH) ? minH : 0) * 60 + (Number.isFinite(minM) ? minM : 0);
  const endMins = (Number.isFinite(maxH) ? maxH : 23) * 60 + (Number.isFinite(maxM) ? maxM : 45);

  const slots: string[] = [];
  for (let m = startMins; m <= endMins; m += 15) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }
  return slots.length > 0 ? slots : ["09:00", "12:00", "15:00", "18:00"];
}

export function TimePicker({
  id,
  value,
  onChange,
  min = "00:00",
  max = "23:45",
  ariaLabel = "Time",
  align = "left",
}: {
  id?: string;
  value: string;
  onChange: (time: string) => void;
  min?: string;
  max?: string;
  ariaLabel?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const slots = useMemo(() => buildSlots(min, max), [min, max]);

  useEffect(() => {
    if (!open) return;

    const listEl = listRef.current;
    if (listEl) {
      const selectedEl = listEl.querySelector<HTMLElement>('[aria-selected="true"]');
      if (selectedEl) {
        const targetTop =
          selectedEl.offsetTop - listEl.clientHeight / 2 + selectedEl.offsetHeight / 2;
        listEl.scrollTop = Math.max(0, targetTop);
      }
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

  return (
    <div ref={wrapRef} className="relative w-full min-w-0">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-[44px] w-full items-center justify-between gap-1.5 rounded-xl border px-3 text-left text-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#B9F12F]/50 ${
          open
            ? "border-[#B9F12F] bg-white text-[#0B3048] shadow-md"
            : "border-[#0B3048]/15 bg-white/95 text-[#0B3048] hover:border-[#B9F12F] hover:bg-white"
        }`}
      >
        <span className="price-mono truncate font-bold text-[#0B3048]">{value}</span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`h-3.5 w-3.5 shrink-0 text-[#0B3048]/75 transition-transform ${
            open ? "rotate-180 text-[#0B3048]" : ""
          }`}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full z-[60] mt-2 max-h-60 w-36 overflow-y-auto rounded-2xl border border-[#B9F12F]/45 bg-[#0B3048] p-1.5 text-[#F2F0EA] shadow-2xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {slots.map((slot) => {
            const selected = slot === value;
            return (
              <li key={slot}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(slot);
                    setOpen(false);
                  }}
                  className={`price-mono flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors ${
                    selected
                      ? "bg-[#B9F12F] text-[#0B3048]"
                      : "text-[#F2F0EA] hover:bg-white/10 hover:text-[#B9F12F]"
                  }`}
                >
                  <span>{slot}</span>
                  {selected && <span aria-hidden="true">&#10003;</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

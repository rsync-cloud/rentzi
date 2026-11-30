"use client";

import { useLayoutEffect, useRef, useState } from "react";

export function FieldHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const tipRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) {
      setCoords(null);
      return;
    }
    const pad = 12;
    const rect = btnRef.current.getBoundingClientRect();
    const tipWidth = Math.min(256, window.innerWidth - pad * 2);
    const tipHeight = tipRef.current?.offsetHeight || 68;

    const idealLeft = rect.left + rect.width / 2 - tipWidth / 2;
    const left = Math.max(pad, Math.min(idealLeft, window.innerWidth - tipWidth - pad));

    const aboveTop = rect.top - tipHeight - 8;
    const top =
      aboveTop >= pad
        ? aboveTop
        : Math.min(rect.bottom + 8, window.innerHeight - tipHeight - pad);

    setCoords({ left, top });
  }, [open, text]);

  return (
    <span
      className="relative ml-1.5 inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label={text}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        style={{
          width: "14px",
          height: "14px",
          minWidth: "14px",
          minHeight: "14px",
          maxWidth: "14px",
          maxHeight: "14px",
          padding: 0,
        }}
        className="inline-flex items-center justify-center rounded-full border border-stone/70 bg-bone text-[9px] font-bold leading-none text-stone hover:border-ink hover:bg-fog/50 hover:text-ink focus:outline-none"
      >
        ?
      </button>
      {open && (
        <span
          ref={tipRef}
          role="tooltip"
          style={{
            left: coords ? `${coords.left}px` : "12px",
            top: coords ? `${coords.top}px` : "12px",
            width: "min(16rem, calc(100vw - 1.5rem))",
          }}
          className="pointer-events-none fixed z-50 rounded-sm border border-fog bg-ink px-3 py-2 text-xs font-normal leading-relaxed text-bone shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}

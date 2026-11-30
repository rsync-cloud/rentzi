"use client";

import { useState } from "react";

export function FieldHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative ml-1.5 inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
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
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 w-64 -translate-x-1/2 rounded-sm border border-fog bg-ink px-3 py-2 text-xs font-normal leading-relaxed text-bone shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";

export type DropdownOption = {
  value: string;
  label: string;
  meta?: string;
  starred?: boolean;
};

function OptionStarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="#16A34A"
      stroke="#1D4ED8"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function CustomDropdown({
  name,
  value,
  onChange,
  options,
  placeholder = "Select...",
  ariaLabel,
  size = "md",
  hasError = false,
  showLocationPin = false,
  required = false,
}: {
  name?: string;
  value: string;
  onChange: (val: string) => void;
  options: readonly DropdownOption[];
  placeholder?: string;
  ariaLabel: string;
  hasError?: boolean;
  showLocationPin?: boolean;
  required?: boolean;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Enforce strict option allowlist on selection
  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;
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

  function handleSelect(val: string) {
    if (!options.some((o) => o.value === val)) return;
    onChange(val);
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative w-full min-w-0">
      {name && (
        <input
          type="hidden"
          name={name}
          value={selectedOption ? selectedOption.value : ""}
          required={required}
        />
      )}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`neu-picker-trigger flex ${size === "sm" ? "h-10" : "h-14"} w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#0B3048]/30 ${
          hasError
            ? "border-error bg-white text-[#0B3048] focus:border-error focus:ring-error/25"
            : open
              ? "border-[#0B3048] bg-white text-[#0B3048] shadow-md"
              : "border-[#0B3048]/15 bg-white/95 text-[#0B3048] hover:border-[#0B3048] hover:bg-white"
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-2 truncate">
          {showLocationPin && (
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-[#0B3048] dark:text-[#B9F12F]" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M9.69 18.933l.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.273 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003zM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z"
                clipRule="evenodd"
              />
            </svg>
          )}
          <span className={selectedOption ? "truncate font-semibold text-[#0B3048]" : "truncate font-medium text-[#0B3048]/70"}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`h-4 w-4 shrink-0 text-[#0B3048]/70 transition-transform ${
            open ? "rotate-180 text-[#0B3048]" : ""
          }`}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute top-full left-0 z-[60] mt-2 max-h-60 w-full overflow-y-auto rounded-2xl border border-[#B9F12F]/40 bg-white p-1.5 text-[#0B3048] shadow-2xl"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => handleSelect(opt.value)}
                  className={`neu-listbox-option flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                    selected
                      ? "bg-[#0B3048] text-[#B9F12F]"
                      : "text-[#0B3048] hover:bg-[#0B3048]/5 hover:text-[#0B3048]"
                  }`}
                >
                  <span className="flex min-w-0 flex-col text-left">
                    <span className="flex items-center gap-1.5">
                      {opt.starred && <OptionStarIcon />}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {opt.meta && (
                      <span
                        className={`mt-0.5 text-[11px] font-medium ${
                          selected ? "text-white/80" : "text-[#0B3048]/65"
                        }`}
                      >
                        {opt.meta}
                      </span>
                    )}
                  </span>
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

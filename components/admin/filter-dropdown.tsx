"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function FilterDropdown({
  label,
  value,
  children,
  width = "w-48",
}: {
  label: string;
  value: string;
  children: React.ReactNode;
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlKey = `${pathname}?${searchParams.toString()}`;

  // Close on URL change (filter applied via <Link> inside)
  useEffect(() => {
    setOpen(false);
  }, [urlKey]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function onMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div ref={ref} className="relative text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex cursor-pointer items-center gap-2 rounded-sm border border-fog bg-white px-3 py-1 text-stone hover:border-stone"
      >
        <span className="font-medium text-ink">{label}:</span>
        <span>{value}</span>
        <span
          className={`text-stone transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          &#9662;
        </span>
      </button>

      {open && (
        <div
          className={`absolute left-0 top-full z-30 mt-1 ${width} rounded-sm border border-fog bg-white p-1 shadow-lg`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

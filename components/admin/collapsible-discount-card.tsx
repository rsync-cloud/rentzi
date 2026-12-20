"use client";

import { useState } from "react";

export function CollapsibleDiscountCard({
  title,
  subtitle,
  active,
  badgeText,
  children,
}: {
  title: string;
  subtitle: string;
  active: boolean;
  badgeText?: string;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition-all ${
        expanded
          ? "border-[#0B3048]/30 bg-white shadow-[0_12px_28px_-12px_rgba(11,48,72,0.18)]"
          : "border-[#0B3048]/15 bg-white shadow-2xs hover:border-[#0B3048]/30"
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F7F9FB]"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-extrabold text-[#0B3048]">
              {title}
            </span>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                active
                  ? "bg-[#B9F12F] text-[#0B3048]"
                  : "bg-[#ECEEF3] text-[#0B3048]/60"
              }`}
            >
              {active ? "Enabled" : "Disabled"}
            </span>
            {badgeText && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-[#0B3048] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B9F12F]">
                {badgeText}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-stone">{subtitle}</p>
        </div>

        <svg
          className={`h-4 w-4 shrink-0 text-[#0B3048] transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {expanded && (
        <div className="border-t border-[#0B3048]/10 bg-[#FAFBFD] p-5">
          {children}
        </div>
      )}
    </div>
  );
}

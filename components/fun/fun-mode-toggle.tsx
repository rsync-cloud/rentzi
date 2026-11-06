"use client";

import { useFunMode } from "@/lib/fun/fun-preference";

export function FunModeToggle() {
  const { enabled, hydrated, toggle } = useFunMode();
  if (!hydrated) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      className="flex items-center gap-1.5 text-xs text-bone/80 transition-colors hover:text-bone dark:text-ink/80 dark:hover:text-ink"
      title={enabled ? "Disable fun mode" : "Enable fun mode (car cursor + sounds)"}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="h-3.5 w-3.5"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span>Fun mode {enabled ? "on" : "off"}</span>
    </button>
  );
}

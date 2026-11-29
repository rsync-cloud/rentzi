const STEPS = ["Your rental", "Your details", "Review & Pay"];

export function ProgressBar({ current }: { current: number }) {
  return (
    <nav aria-label="Booking progress" className="mb-8">
      <ol className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-fog bg-white px-4 py-3 shadow-2xs">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < current;
          const active = n === current;
          return (
            <li key={label} className="flex shrink-0 items-center gap-2.5">
              <span
                aria-current={active ? "step" : undefined}
                className={`price-mono flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                  done
                    ? "bg-bush text-bone"
                    : active
                    ? "bg-rust text-white shadow-2xs"
                    : "border border-fog bg-bone text-stone"
                }`}
              >
                {done ? "✓" : n}
              </span>
              <span
                className={`text-xs sm:text-sm ${
                  active
                    ? "font-semibold text-ink"
                    : done
                    ? "font-medium text-bush"
                    : "text-stone"
                }`}
              >
                {label}
              </span>
              {i < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-px w-6 sm:w-10 ${done ? "bg-bush/50" : "bg-fog"}`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

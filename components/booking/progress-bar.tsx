const STEPS = ["Vehicle", "Extras", "Cover", "Driver", "Confirm", "Payment", "Done"];

export function ProgressBar({ current }: { current: number }) {
  return (
    <ol className="mb-8 flex items-center gap-2 overflow-x-auto">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="flex shrink-0 items-center gap-2">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold ${
                done
                  ? "border-rust bg-rust text-white"
                  : active
                  ? "border-rust bg-bone text-rust"
                  : "border-fog bg-bone text-stone"
              }`}
            >
              {done ? "✓" : n}
            </span>
            <span className={`text-xs ${active ? "font-medium text-ink" : "text-stone"}`}>
              {label}
            </span>
            {i < STEPS.length - 1 && <span className="h-px w-6 bg-fog" />}
          </li>
        );
      })}
    </ol>
  );
}

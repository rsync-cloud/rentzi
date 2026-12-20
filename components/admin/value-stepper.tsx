"use client";

export function ValueStepper({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  decimals = 0,
  ariaLabel = "Value",
  disabled = false,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const clamp = (n: number) => {
    const safe = Number.isFinite(n) ? n : min;
    const bounded = Math.max(min, max !== undefined ? Math.min(max, safe) : safe);
    return decimals > 0 ? Number(bounded.toFixed(decimals)) : Math.round(bounded);
  };

  return (
    <div className="flex h-10 w-full max-w-44 items-center overflow-hidden rounded-xl border border-[#0B3048]/15 bg-white focus-within:border-[#0B3048] focus-within:ring-2 focus-within:ring-[#0B3048]/15">
      <button
        type="button"
        disabled={disabled || value <= min}
        aria-label={`Decrease ${ariaLabel}`}
        onClick={() => onChange(clamp(value - step))}
        className="flex h-full w-9 shrink-0 items-center justify-center border-r border-[#0B3048]/10 text-sm font-bold text-[#0B3048] transition-colors hover:bg-[#FAFBFD] disabled:opacity-40"
      >
        −
      </button>
      <input
        type="number"
        aria-label={ariaLabel}
        disabled={disabled}
        min={min}
        max={max}
        step={decimals > 0 ? `0.${"0".repeat(decimals - 1)}1` : String(step)}
        value={decimals > 0 ? value.toFixed(decimals) : String(value)}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="h-full w-full min-w-0 bg-transparent px-2 text-center text-xs font-extrabold text-[#0B3048] price-mono focus:outline-none"
      />
      <button
        type="button"
        disabled={disabled || (max !== undefined && value >= max)}
        aria-label={`Increase ${ariaLabel}`}
        onClick={() => onChange(clamp(value + step))}
        className="flex h-full w-9 shrink-0 items-center justify-center border-l border-[#0B3048]/10 text-sm font-bold text-[#0B3048] transition-colors hover:bg-[#FAFBFD] disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}

import React from "react";

type SpecBadgesProps = {
  seats: number;
  transmission: string;
  fuelType: string;
  fuelAverage?: string | null;
  fiveStarSafety?: boolean;
  className?: string;
  pillClassName?: string;
  iconClassName?: string;
};

export function SeatIcon({ className = "h-3.5 w-3.5 shrink-0 text-bush" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

export function TransmissionIcon({ className = "h-3.5 w-3.5 shrink-0 text-bush" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="6" cy="6" r="2" />
      <circle cx="12" cy="6" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="6" cy="18" r="2" />
      <circle cx="12" cy="18" r="2" />
      <path d="M6 8v8" />
      <path d="M12 8v8" />
      <path d="M18 8v4H6" />
    </svg>
  );
}

export function FuelIcon({
  fuelType,
  className = "h-3.5 w-3.5 shrink-0 text-bush",
}: {
  fuelType?: string;
  className?: string;
}) {
  const normalized = fuelType?.toLowerCase() ?? "";
  if (normalized === "ev" || normalized === "electric") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 22V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
      <path d="M15 10h2a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 4" />
      <path d="M6 10h6" />
      <path d="M2 22h14" />
    </svg>
  );
}


export function FuelAverageIcon({ className = "h-3.5 w-3.5 shrink-0 text-bush" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
    </svg>
  );
}

export function SafetyStarIcon({ className = "h-3.5 w-3.5 shrink-0 text-bush" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function SpecBadges({
  seats,
  transmission,
  fuelType,
  fuelAverage,
  fiveStarSafety,
  className = "mt-3 flex flex-wrap gap-1.5 text-xs",
  pillClassName = "inline-flex items-center gap-1.5 rounded-full bg-bone px-2.5 py-1 font-medium text-ink",
  iconClassName = "h-3.5 w-3.5 shrink-0 text-bush",
}: SpecBadgesProps) {
  return (
    <div className={className}>
      <span className={pillClassName}>
        <SeatIcon className={iconClassName} />
        <span>{seats}</span>
      </span>
      <span className={pillClassName}>
        <TransmissionIcon className={iconClassName} />
        <span>{transmission}</span>
      </span>
      <span className={pillClassName}>
        <FuelIcon fuelType={fuelType} className={iconClassName} />
        <span>{fuelType}</span>
      </span>
      {fuelAverage && fuelAverage.trim() ? (
        <span
          className={pillClassName}
          title={`Fuel average: ${fuelAverage.trim()}`}
          aria-label={`Fuel average: ${fuelAverage.trim()}`}
        >
          <FuelAverageIcon className={iconClassName} />
          <span>{fuelAverage.trim()}</span>
        </span>
      ) : null}
      {fiveStarSafety ? (
        <span
          className={pillClassName}
          title="5-Star Safety Rating"
          aria-label="5-Star Safety Rating"
        >
          <SafetyStarIcon className={iconClassName} />
          <span>5-Star</span>
        </span>
      ) : null}
    </div>
  );
}

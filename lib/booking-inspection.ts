export const FUEL_LEVELS = [
  "Empty",
  "1/8",
  "2/8",
  "3/8",
  "4/8",
  "5/8",
  "6/8",
  "7/8",
  "Full",
] as const;
export type FuelLevel = (typeof FUEL_LEVELS)[number];

const LEGACY_AND_ALIAS_FUEL_MAP: Record<string, FuelLevel> = {
  Empty: "Empty",
  Quarter: "2/8",
  "1/4": "2/8",
  Half: "4/8",
  "1/2": "4/8",
  "Three-Quarter": "6/8",
  "3/4": "6/8",
  Full: "Full",
};

/**
 * Normalizes valid 8-section fuel levels and legacy aliases.
 * Returns null for null/undefined/empty/unknown/non-string values.
 */
export function normalizeFuelLevel(level: unknown): FuelLevel | null {
  if (typeof level !== "string") return null;
  const trimmed = level.trim();
  if (!trimmed) return null;
  if ((FUEL_LEVELS as readonly string[]).includes(trimmed)) {
    return trimmed as FuelLevel;
  }
  return LEGACY_AND_ALIAS_FUEL_MAP[trimmed] ?? null;
}

/** Strict check against the canonical 8-section fuel levels. */
export function isFuelLevel(v: unknown): v is FuelLevel {
  return typeof v === "string" && (FUEL_LEVELS as readonly string[]).includes(v);
}

/** Returns 0..8 index for valid/legacy levels, or -1 for invalid/missing levels. */
export function fuelLevelIndex(level: unknown): number {
  const normalized = normalizeFuelLevel(level);
  if (!normalized) return -1;
  return (FUEL_LEVELS as readonly string[]).indexOf(normalized);
}

/**
 * Percentage drop between pickup and return fuel levels (0..100).
 * Negative/invalid scenarios:
 * - Missing or invalid pickup/return fuel -> 0 (never NaN or negative)
 * - Returned fuel equal to or higher than pickup fuel -> 0 (no refuel drop)
 */
export function fuelDropPercent(pickup: unknown, returned: unknown): number {
  const a = fuelLevelIndex(pickup);
  const b = fuelLevelIndex(returned);
  if (a < 0 || b < 0 || b >= a) return 0;
  return Math.round(((a - b) / (FUEL_LEVELS.length - 1)) * 100);
}

/** Hours past the scheduled return time. 0 if on time, early, or invalid date. */
export function hoursLate(dueAt: Date, returnedAt: Date): number {
  if (!(dueAt instanceof Date) || !(returnedAt instanceof Date)) return 0;
  if (Number.isNaN(dueAt.getTime()) || Number.isNaN(returnedAt.getTime())) return 0;
  const diff = returnedAt.getTime() - dueAt.getTime();
  if (diff <= 0) return 0;
  return diff / 3_600_000;
}

/** Suggested late-fee in whole rental-day units beyond grace (informational). */
export function suggestedLateDays(hoursPastDue: number, graceHours = 1): number {
  if (!Number.isFinite(hoursPastDue) || hoursPastDue <= graceHours) return 0;
  return Math.ceil((hoursPastDue - graceHours) / 24);
}

/** Returns percentage (0..100) for a fuel level, or null if missing/unrecognized. */
export function fuelLevelPercent(level: unknown): number | null {
  const idx = fuelLevelIndex(level);
  if (idx < 0) return null;
  return Math.round((idx / (FUEL_LEVELS.length - 1)) * 100);
}

/**
 * Formats a fuel level with percentage for admin frontend display, e.g. "2/8 (25%)".
 * Falls back to raw string or "-" when missing/unrecognized.
 */
export function formatFuelLevelWithPercent(level: unknown): string {
  const normalized = normalizeFuelLevel(level);
  if (!normalized) {
    if (typeof level === "string" && level.trim()) return level.trim();
    return "-";
  }
  const pct = fuelLevelPercent(normalized);
  return pct == null ? normalized : `${normalized} (${pct}%)`;
}

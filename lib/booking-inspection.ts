export const FUEL_LEVELS = ["Empty", "Quarter", "Half", "Three-Quarter", "Full"] as const;
export type FuelLevel = (typeof FUEL_LEVELS)[number];

export function isFuelLevel(v: unknown): v is FuelLevel {
  return typeof v === "string" && (FUEL_LEVELS as readonly string[]).includes(v);
}

export function fuelLevelIndex(level: string | null | undefined): number {
  if (!level) return -1;
  return (FUEL_LEVELS as readonly string[]).indexOf(level);
}

/** Percentage drop between pickup and return fuel levels (0-100). */
export function fuelDropPercent(pickup: string | null | undefined, returned: string | null | undefined): number {
  const a = fuelLevelIndex(pickup);
  const b = fuelLevelIndex(returned);
  if (a < 0 || b < 0 || b >= a) return 0;
  return Math.round(((a - b) / (FUEL_LEVELS.length - 1)) * 100);
}

/** Hours past the scheduled return time. 0 if on time or early. */
export function hoursLate(dueAt: Date, returnedAt: Date): number {
  const diff = returnedAt.getTime() - dueAt.getTime();
  if (diff <= 0) return 0;
  return diff / 3_600_000;
}

/** Suggested late-fee in whole rental-day units beyond grace (informational). */
export function suggestedLateDays(hoursPastDue: number, graceHours = 1): number {
  if (hoursPastDue <= graceHours) return 0;
  return Math.ceil((hoursPastDue - graceHours) / 24);
}

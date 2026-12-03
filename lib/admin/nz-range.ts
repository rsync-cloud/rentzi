import { nzDateTimeToUtc } from "@/lib/nz-time";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function nzTodayString(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/**
 * Validates and normalizes an NZ calendar date string (YYYY-MM-DD).
 * Returns null if missing, malformed, or a non-existent calendar date (e.g. 2026-02-30).
 */
export function parseValidNzDate(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const day = Number(match[3]);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(y, m - 1, day));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function addNzDays(dateStr: string, deltaDays: number): string {
  const valid = parseValidNzDate(dateStr) ?? nzTodayString();
  const [y, m, day] = valid.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, day + deltaDays));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

export function nzTomorrowString(d = new Date()): string {
  return addNzDays(nzTodayString(d), 1);
}

export function nzDayRangeForDate(dateStr?: string | null): {
  date: string;
  start: Date;
  end: Date;
  isValidInput: boolean;
} {
  const parsed = parseValidNzDate(dateStr);
  const effective = parsed ?? nzTodayString();
  const nextDay = addNzDays(effective, 1);
  return {
    date: effective,
    start: nzDateTimeToUtc(effective, "00:00"),
    end: nzDateTimeToUtc(nextDay, "00:00"),
    isValidInput: !dateStr || parsed !== null,
  };
}

export function nzDayRange(): { start: Date; end: Date } {
  const { start, end } = nzDayRangeForDate(nzTodayString());
  return { start, end };
}

export function nzMonthStart(): Date {
  const today = nzTodayString();
  const [y, m] = today.split("-");
  return nzDateTimeToUtc(`${y}-${m}-01`, "00:00");
}

export function nzWeekStart(): Date {
  const d = new Date();
  const dayOfWeek = d.getUTCDay(); // 0 = Sunday
  const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday start
  d.setUTCDate(d.getUTCDate() - diff);
  return nzDateTimeToUtc(nzTodayString(d), "00:00");
}

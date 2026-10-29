import { nzDateTimeToUtc } from "@/lib/nz-time";

export function nzTodayString(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function nzTomorrowString(d = new Date()): string {
  const today = nzTodayString(d);
  const [y, m, day] = today.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, day + 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

export function nzDayRange(): { start: Date; end: Date } {
  return {
    start: nzDateTimeToUtc(nzTodayString(), "00:00"),
    end: nzDateTimeToUtc(nzTomorrowString(), "00:00"),
  };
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

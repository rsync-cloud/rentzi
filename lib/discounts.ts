import { prisma } from "@/lib/prisma";

export type DiscountConfig = {
  type: "Fixed" | "Percent";
  value: number; // cents if Fixed, 0-100 if Percent
  maxHoursBefore?: number;
  minDaysAhead?: number;
};

export type LengthTier = {
  minDays: number;
  type: "Fixed" | "Percent";
  value: number;
};

export const SPECIAL_DISCOUNT_TYPES = [
  "BookingWindow1",
  "BookingWindow2",
  "DayOfWeek1",
  "DayOfWeek2",
  "PickupSeason1",
  "PickupSeason2",
] as const;

export type SpecialDiscountType = (typeof SPECIAL_DISCOUNT_TYPES)[number];
export type DayOfWeekScope = "pickup" | "return" | "both";

export type SpecialDiscountConfig = {
  title: string;
  type: "Fixed" | "Percent";
  value: number; // cents if Fixed, 0-100 if Percent
  startDate?: string; // YYYY-MM-DD (BookingWindow & PickupSeason)
  endDate?: string;   // YYYY-MM-DD (BookingWindow & PickupSeason)
  days?: number[];    // 0=Sun..6=Sat (DayOfWeek)
  scope?: DayOfWeekScope; // DayOfWeek
};

export type SpecialDiscountRuleRecord = {
  slotType: SpecialDiscountType;
  active: boolean;
  config: SpecialDiscountConfig;
};

const NZ_TZ = "Pacific/Auckland";
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** Format a Date as YYYY-MM-DD in Pacific/Auckland */
export function toAucklandDateString(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: NZ_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${day}`;
}

/** Return weekday 0=Sun..6=Sat in Pacific/Auckland (DST-safe) */
export function toAucklandWeekday(d: Date): number {
  const short = new Intl.DateTimeFormat("en-US", {
    timeZone: NZ_TZ,
    weekday: "short",
  }).format(d);
  const idx = DAY_SHORT.indexOf(short as (typeof DAY_SHORT)[number]);
  return idx === -1 ? d.getUTCDay() : idx;
}

/** Parse YYYY-MM-DD to valid calendar date parts or null */
export function parseIsoDateParts(iso?: string): { y: number; m: number; d: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return { y, m, d };
}

/**
 * Checks if targetDate ("YYYY-MM-DD") falls within [startDate, endDate].
 * Supports exact ISO date ranges AND optional year-wrap seasonal ranges (e.g. 2026-12-20 to 2026-01-10 -> matches MM-DD).
 */
export function isDateInRange(
  targetIso: string,
  startIso?: string,
  endIso?: string,
  allowYearWrap = false,
): boolean {
  if (!startIso || !endIso) return false;
  if (!parseIsoDateParts(targetIso) || !parseIsoDateParts(startIso) || !parseIsoDateParts(endIso)) {
    return false;
  }
  if (startIso <= endIso) {
    return targetIso >= startIso && targetIso <= endIso;
  }
  if (!allowYearWrap) return false;
  // Year-wrap check using MM-DD so e.g. Dec 20 – Jan 10 works across year boundary
  const targetMd = targetIso.slice(5);
  const startMd = startIso.slice(5);
  const endMd = endIso.slice(5);
  return targetMd >= startMd || targetMd <= endMd;
}

export function formatDateRangeLabel(startIso?: string, endIso?: string): string | null {
  const s = parseIsoDateParts(startIso);
  const e = parseIsoDateParts(endIso);
  if (!s || !e) return null;
  const sLabel = `${s.d} ${MONTH_SHORT[s.m - 1]}`;
  const eLabel = `${e.d} ${MONTH_SHORT[e.m - 1]}`;
  return sLabel === eLabel ? sLabel : `${sLabel} - ${eLabel}`;
}

export function formatDaysLabel(days?: number[]): string | null {
  if (!Array.isArray(days) || days.length === 0) return null;
  const unique = [...new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  if (unique.length === 0) return null;
  if (unique.length === 7) return "Every day";
  // Detect contiguous Mon-Thu / Mon-Fri style spans
  const isContiguous = unique.every((d, i) => i === 0 || d === unique[i - 1] + 1);
  if (isContiguous && unique.length >= 3) {
    return `${DAY_SHORT[unique[0]]} - ${DAY_SHORT[unique[unique.length - 1]]}`;
  }
  return unique.map((d) => DAY_SHORT[d]).join(", ");
}

export function defaultSpecialTitle(slotType: SpecialDiscountType): string {
  switch (slotType) {
    case "BookingWindow1": return "Holiday Special";
    case "BookingWindow2": return "Limited-Time Offer";
    case "DayOfWeek1": return "Midweek Special";
    case "DayOfWeek2": return "Weekday Saver";
    case "PickupSeason1": return "Slow Season";
    case "PickupSeason2": return "Seasonal Special";
  }
}

export async function getDiscountRule(
  type: "EarlyBird" | "LastMinute" | "Loyalty",
): Promise<{ active: boolean; config: DiscountConfig | null }> {
  const rule = await prisma.discountRule.findFirst({ where: { type } });
  if (!rule) return { active: false, config: null };

  const raw = rule.configJson as Record<string, unknown>;
  const isLegacy = typeof raw.pct === "number" && !raw.type;
  const config: DiscountConfig = isLegacy
    ? {
        type: "Percent",
        value: raw.pct as number,
        maxHoursBefore: typeof raw.maxHoursBefore === "number" ? raw.maxHoursBefore : 48,
        minDaysAhead: typeof raw.minDaysAhead === "number" ? raw.minDaysAhead : 30,
      }
    : {
        type: (raw.type as "Fixed" | "Percent") ?? "Percent",
        value: typeof raw.value === "number" ? raw.value : 0,
        maxHoursBefore: typeof raw.maxHoursBefore === "number" ? raw.maxHoursBefore : 48,
        minDaysAhead: typeof raw.minDaysAhead === "number" ? raw.minDaysAhead : 30,
      };

  return { active: rule.active, config };
}

export async function getSpecialDiscountRules(): Promise<SpecialDiscountRuleRecord[]> {
  const rows = await prisma.discountRule.findMany({
    where: { type: { in: [...SPECIAL_DISCOUNT_TYPES] } },
  });
  const byType = new Map(rows.map((r) => [r.type, r]));

  return SPECIAL_DISCOUNT_TYPES.map((slotType) => {
    const row = byType.get(slotType);
    const raw = (row?.configJson ?? {}) as Record<string, unknown>;
    const type: "Fixed" | "Percent" = raw.type === "Fixed" ? "Fixed" : "Percent";
    const value = typeof raw.value === "number" && Number.isFinite(raw.value) ? Math.max(0, raw.value) : 0;
    const title =
      typeof raw.title === "string" && raw.title.trim().length > 0
        ? raw.title.trim()
        : defaultSpecialTitle(slotType);
    const startDate = typeof raw.startDate === "string" ? raw.startDate : undefined;
    const endDate = typeof raw.endDate === "string" ? raw.endDate : undefined;
    const days = Array.isArray(raw.days)
      ? raw.days.filter((d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6)
      : undefined;
    const scope: DayOfWeekScope =
      raw.scope === "pickup" || raw.scope === "return" || raw.scope === "both" ? raw.scope : "both";

    return {
      slotType,
      active: row?.active ?? false,
      config: { title, type, value, startDate, endDate, days, scope },
    };
  });
}

export function doesSpecialDiscountQualify(
  rule: SpecialDiscountRuleRecord,
  context: { now?: Date; pickupDate: Date; returnDate: Date },
): boolean {
  if (!rule.active || rule.config.value <= 0) return false;
  const { slotType, config } = rule;

  if (slotType === "BookingWindow1" || slotType === "BookingWindow2") {
    const nowIso = toAucklandDateString(context.now ?? new Date());
    return isDateInRange(nowIso, config.startDate, config.endDate, false);
  }

  if (slotType === "PickupSeason1" || slotType === "PickupSeason2") {
    const pickupIso = toAucklandDateString(context.pickupDate);
    return isDateInRange(pickupIso, config.startDate, config.endDate, true);
  }

  if (slotType === "DayOfWeek1" || slotType === "DayOfWeek2") {
    const allowed = new Set(config.days ?? []);
    if (allowed.size === 0) return false;
    const pickupDay = toAucklandWeekday(context.pickupDate);
    const returnDay = toAucklandWeekday(context.returnDate);
    const scope = config.scope ?? "both";
    if (scope === "pickup") return allowed.has(pickupDay);
    if (scope === "return") return allowed.has(returnDay);
    return allowed.has(pickupDay) && allowed.has(returnDay);
  }

  return false;
}

export async function getLengthDiscountTiers(): Promise<LengthTier[]> {
  const rule = await prisma.discountRule.findFirst({ where: { type: "Length" } });
  if (!rule || !rule.active) return [];

  const raw = rule.configJson as { tiers?: unknown[] };
  if (!Array.isArray(raw.tiers)) return [];

  const out: LengthTier[] = [];
  for (const t of raw.tiers as Record<string, unknown>[]) {
    if (typeof t.min === "number" && typeof t.pct === "number") {
      if (t.pct > 0) out.push({ minDays: t.min, type: "Percent", value: t.pct });
    } else if (typeof t.minDays === "number" && typeof t.value === "number" && typeof t.type === "string") {
      out.push({
        minDays: t.minDays,
        type: t.type as "Fixed" | "Percent",
        value: t.value,
      });
    }
  }
  return out;
}

export function computeDiscountAmount(
  config: { type: "Fixed" | "Percent"; value: number },
  baseAmount: number,
): number {
  if (config.value <= 0 || baseAmount <= 0) return 0;
  if (config.type === "Percent") {
    const clampedPct = Math.min(Math.max(config.value, 0), 100);
    return Math.min(Math.round((baseAmount * clampedPct) / 100), baseAmount);
  }
  return Math.min(Math.round(config.value), baseAmount);
}

// ── Active offers for marketing banners ──
export type ActiveOffer = {
  kind: "EarlyBird" | "LastMinute" | "Length" | SpecialDiscountType;
  label: string;
  title?: string;
  type: "Fixed" | "Percent";
  value: number;
  threshold: string;
  dateLabel?: string;
  scope?: DayOfWeekScope;
  showCalendarIcon?: boolean;
  tiers?: LengthTier[];
};

export async function getActiveOffers(): Promise<ActiveOffer[]> {
  const [eb, lm, lengthTiers, specialRules] = await Promise.all([
    getDiscountRule("EarlyBird"),
    getDiscountRule("LastMinute"),
    getLengthDiscountTiers(),
    getSpecialDiscountRules(),
  ]);
  const out: ActiveOffer[] = [];

  if (eb.active && eb.config && eb.config.value > 0) {
    out.push({
      kind: "EarlyBird",
      label: eb.config.type === "Percent"
        ? `Book ${eb.config.minDaysAhead ?? 30}+ days ahead and save ${eb.config.value}%`
        : `Book ${eb.config.minDaysAhead ?? 30}+ days ahead and save $${(eb.config.value / 100).toFixed(2)}`,
      type: eb.config.type,
      value: eb.config.value,
      threshold: `${eb.config.minDaysAhead ?? 30}+ days ahead`,
    });
  }

  if (lm.active && lm.config && lm.config.value > 0) {
    out.push({
      kind: "LastMinute",
      label: lm.config.type === "Percent"
        ? `Book within ${lm.config.maxHoursBefore ?? 48} hours and save ${lm.config.value}%`
        : `Book within ${lm.config.maxHoursBefore ?? 48} hours and save $${(lm.config.value / 100).toFixed(2)}`,
      type: lm.config.type,
      value: lm.config.value,
      threshold: `within ${lm.config.maxHoursBefore ?? 48} hours`,
    });
  }

  if (lengthTiers.length > 0) {
    const activeSorted = [...lengthTiers]
      .filter((t) => t.value > 0)
      .sort((a, b) => a.minDays - b.minDays);
    const entry = activeSorted[0];
    if (entry) {
      out.push({
        kind: "Length",
        label: entry.type === "Percent"
          ? `Rent ${entry.minDays}+ days and save ${entry.value}%`
          : `Rent ${entry.minDays}+ days and save $${(entry.value / 100).toFixed(2)}`,
        type: entry.type,
        value: entry.value,
        threshold: `${entry.minDays}+ days`,
        tiers: activeSorted,
      });
    }
  }

  for (const rule of specialRules) {
    if (!rule.active || rule.config.value <= 0) continue;
    const { slotType, config } = rule;
    const saveText =
      config.type === "Percent" ? `${config.value}%` : `$${(config.value / 100).toFixed(2)}`;

    if (slotType === "BookingWindow1" || slotType === "BookingWindow2") {
      const dateLabel = formatDateRangeLabel(config.startDate, config.endDate);
      if (!dateLabel) continue;
      out.push({
        kind: slotType,
        title: config.title,
        label: `${saveText} off all bookings made between ${dateLabel}`,
        type: config.type,
        value: config.value,
        threshold: dateLabel,
        dateLabel,
        showCalendarIcon: true,
      });
    } else if (slotType === "DayOfWeek1" || slotType === "DayOfWeek2") {
      const dayLabel = formatDaysLabel(config.days);
      if (!dayLabel) continue;
      const scope = config.scope ?? "both";
      const scopeText =
        scope === "pickup"
          ? "pick-up on"
          : scope === "return"
            ? "return on"
            : "pick-up and return on";
      out.push({
        kind: slotType,
        title: config.title,
        label: `${saveText} off bookings with ${scopeText} ${dayLabel}`,
        type: config.type,
        value: config.value,
        threshold: dayLabel,
        dateLabel: dayLabel,
        scope,
      });
    } else if (slotType === "PickupSeason1" || slotType === "PickupSeason2") {
      const dateLabel = formatDateRangeLabel(config.startDate, config.endDate);
      if (!dateLabel) continue;
      out.push({
        kind: slotType,
        title: config.title,
        label: `${saveText} off bookings with pick-up between ${dateLabel}`,
        type: config.type,
        value: config.value,
        threshold: dateLabel,
        dateLabel,
        showCalendarIcon: true,
      });
    }
  }

  return out;
}

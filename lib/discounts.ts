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

export async function getLengthDiscountTiers(): Promise<LengthTier[]> {
  const rule = await prisma.discountRule.findFirst({ where: { type: "Length" } });
  if (!rule || !rule.active) return [];

  const raw = rule.configJson as { tiers?: unknown[] };
  if (!Array.isArray(raw.tiers)) return [];

  // Legacy: { min, max, pct }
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
  if (config.value <= 0) return 0;
  if (config.type === "Percent") {
    return Math.round((baseAmount * Math.min(config.value, 100)) / 100);
  }
  return Math.min(config.value, baseAmount);
}

// ── Active offers for marketing banners ──
export type ActiveOffer = {
  kind: "EarlyBird" | "LastMinute" | "Length";
  label: string;
  type: "Fixed" | "Percent";
  value: number;
  threshold: string; // "30+ days ahead" / "within 48 hours"
  tiers?: LengthTier[];
};

export async function getActiveOffers(): Promise<ActiveOffer[]> {
  const [eb, lm, lengthTiers] = await Promise.all([
    getDiscountRule("EarlyBird"),
    getDiscountRule("LastMinute"),
    getLengthDiscountTiers(),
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

  // Length - shows the entry tier (lowest minDays) - the offer every
  // customer can qualify for, not the extreme long-rental tier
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
          : `Rent ${entry.minDays}+ days and save ${(entry.value / 100).toFixed(2)}`,
        type: entry.type,
        value: entry.value,
        threshold: `${entry.minDays}+ days`,
        tiers: activeSorted,
      });
    }
  }

  return out;
}

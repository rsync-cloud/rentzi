import { prisma } from "@/lib/prisma";

// ── Typed getters with sensible defaults ──
// Any missing setting returns the default; there's always a value to work with.

export async function getSetting<T>(key: string, defaultValue: T): Promise<T> {
  const row = await prisma.setting.findUnique({ where: { key } });
  if (!row || row.valueJson === null) return defaultValue;
  return row.valueJson as T;
}

// Batch - one round-trip for multiple settings
export async function getSettings<K extends string>(
  keys: K[],
): Promise<Record<K, unknown>> {
  const rows = await prisma.setting.findMany({ where: { key: { in: keys } } });
  const out = {} as Record<K, unknown>;
  for (const k of keys) {
    const row = rows.find((r) => r.key === k);
    out[k] = row?.valueJson ?? null;
  }
  return out;
}

export async function getBookingHoldMinutes(): Promise<number> {
  const v = await getSetting("bookingHoldMinutes", { minutes: 15 });
  return Math.max(1, Math.min(v.minutes ?? 15, 120));
}

export async function getBookingResumeHours(): Promise<number> {
  const v = await getSetting("bookingResumeHours", { hours: 24 });
  return Math.max(1, Math.min(v.hours ?? 24, 720));
}

export async function getOneWayFeeCents(): Promise<number> {
  const v = await getSetting("oneWayFee", { amountCents: 7500 });
  return Math.max(0, v.amountCents ?? 7500);
}

export async function getGstRate(): Promise<number> {
  const v = await getSetting("tax", { gstRate: 0.15 });
  return Math.max(0, Math.min(v.gstRate ?? 0.15, 0.5));
}

export async function getMinDriverAge(): Promise<number> {
  const v = await getSetting("minDriverAge", { years: 20 });
  return Math.max(16, Math.min(v.years ?? 20, 30));
}

export async function getMaxBookingWindowDays(): Promise<number> {
  const v = await getSetting("maxBookingWindowDays", { days: 365 });
  return Math.max(1, Math.min(v.days ?? 365, 730));
}

export async function getSearchTimeRange(): Promise<{ min: string; max: string }> {
  const [minV, maxV] = await Promise.all([
    getSetting("searchTimeMin", { time: "05:00" }),
    getSetting("searchTimeMax", { time: "23:00" }),
  ]);
  const valid = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  return {
    min: valid(minV.time) ? minV.time : "05:00",
    max: valid(maxV.time) ? maxV.time : "23:00",
  };
}

export type CancellationTier = {
  minHoursBefore: number;
  refundPercent: number;
  label: string;
};

export async function getCancellationPolicy(): Promise<{ tiers: CancellationTier[] }> {
  const v = await getSetting("cancellationPolicy", {
    tiers: [
      { minHoursBefore: 48, refundPercent: 100, label: "48+ hours before pickup" },
      { minHoursBefore: 24, refundPercent: 50, label: "24-48 hours before pickup" },
      { minHoursBefore: 0, refundPercent: 0, label: "Under 24 hours before pickup" },
    ] as CancellationTier[],
  });
  return { tiers: Array.isArray(v.tiers) ? v.tiers : [] };
}

export async function getQuoteValidityDays(): Promise<number> {
  const v = await getSetting("quoteValidityDays", { days: 7 });
  return Math.max(1, Math.min(v.days ?? 7, 90));
}

export async function getOwnerEmail(): Promise<string | null> {
  const v = await getSetting("business", { ownerEmail: "" });
  return v.ownerEmail || null;
}

export async function getBookingBufferMinutes(): Promise<number> {
  const v = await getSetting("bookingBufferMinutes", { minutes: 60 });
  return Math.max(0, Math.min(v.minutes ?? 60, 480)); // 0-8 hours
}

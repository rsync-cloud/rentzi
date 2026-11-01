import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { asciiHyphen } from "@/lib/utils";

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
  const tiers = Array.isArray(v.tiers) ? v.tiers : [];
  return {
    tiers: tiers.map((t) => ({ ...t, label: asciiHyphen(t.label) })),
  };
}

export async function getQuoteValidityDays(): Promise<number> {
  const v = await getSetting("quoteValidityDays", { days: 7 });
  return Math.max(1, Math.min(v.days ?? 7, 90));
}

export type BusinessInfo = {
  name: string;
  gstNumber: string;
  email: string;
  phone: string;
  ownerEmail: string;
};

export async function getBusinessInfo(): Promise<BusinessInfo> {
  const v = await getSetting<Partial<BusinessInfo>>("business", {});
  return {
    name: v.name ?? "",
    gstNumber: v.gstNumber ?? "",
    email: v.email ?? "",
    phone: v.phone ?? "",
    ownerEmail: v.ownerEmail ?? "",
  };
}

export async function getOwnerEmail(): Promise<string | null> {
  const b = await getBusinessInfo();
  return b.ownerEmail || null;
}

export async function getBookingBufferMinutes(): Promise<number> {
  const v = await getSetting("bookingBufferMinutes", { minutes: 60 });
  return Math.max(0, Math.min(v.minutes ?? 60, 480)); // 0-8 hours
}

// Grace period before an extra day's rental is charged on return.
// NZ standard: 59 min. 0 = strict, 240 = lenient up to 4h.
export async function getGracePeriodMinutes(): Promise<number> {
  const v = await getSetting("gracePeriodMinutes", { minutes: 59 });
  return Math.max(0, Math.min(v.minutes ?? 59, 240));
}

// -- Per-request caches --
// Header, Footer, page bodies, and receipt all need the same business info.
// React cache() dedupes to a single DB query per request tree.
export const getBusinessInfoCached = cache(getBusinessInfo);
export const getGstRateCached = cache(getGstRate);

// Human-friendly description of a tier, auto-generated from hours + percent.
// Ignores the stored label so display always matches the actual numbers.
// Example: { minHoursBefore: 48, refundPercent: 100 } -> "48 or more hours before pickup"
export function cancellationTierDisplay(
  tier: { minHoursBefore: number; refundPercent: number },
  prevTier?: { minHoursBefore: number },
): string {
  const { minHoursBefore } = tier;
  if (minHoursBefore === 0) {
    return prevTier
      ? `Under ${prevTier.minHoursBefore} hours before pickup`
      : "Under 24 hours before pickup";
  }
  if (prevTier) {
    return `${minHoursBefore} to ${prevTier.minHoursBefore} hours before pickup`;
  }
  return `${minHoursBefore} or more hours before pickup`;
}

// -- SMS settings --

export type SmsSettings = {
  pickupEnabled: boolean;
  pickupHoursBefore: number;
  pickupTemplate: string;
  returnEnabled: boolean;
  returnHoursBefore: number;
  returnTemplate: string;
};

const SMS_DEFAULT_PICKUP_TEMPLATE =
  "FernDrive: {vehicle} pickup tomorrow at {pickupTime}, {pickupLocation}. Ref {reference}. Questions? {phone}";

const SMS_DEFAULT_RETURN_TEMPLATE =
  "FernDrive: {vehicle} due back {returnDate} at {returnTime}, {returnLocation}. Running late? {phone}";

export async function getSmsSettings(): Promise<SmsSettings> {
  const v = await getSetting<Partial<SmsSettings>>("smsSettings", {});
  return {
    pickupEnabled: v.pickupEnabled ?? true,
    pickupHoursBefore: Math.max(1, Math.min(v.pickupHoursBefore ?? 24, 72)),
    pickupTemplate: v.pickupTemplate ?? SMS_DEFAULT_PICKUP_TEMPLATE,
    returnEnabled: v.returnEnabled ?? true,
    returnHoursBefore: Math.max(1, Math.min(v.returnHoursBefore ?? 4, 72)),
    returnTemplate: v.returnTemplate ?? SMS_DEFAULT_RETURN_TEMPLATE,
  };
}

export const SMS_DEFAULT_PICKUP = SMS_DEFAULT_PICKUP_TEMPLATE;
export const SMS_DEFAULT_RETURN = SMS_DEFAULT_RETURN_TEMPLATE;

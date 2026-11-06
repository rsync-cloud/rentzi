import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { asciiHyphen } from "@/lib/utils";

// ── Raw getter (uncached) ──
export async function getSetting<T>(key: string, defaultValue: T): Promise<T> {
  const row = await prisma.setting.findUnique({ where: { key } });
  if (!row || row.valueJson === null) return defaultValue;
  return row.valueJson as T;
}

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

// ── Cached getters (60s, tag: "settings") ──
// Every page hits these 4-5 times. Caching across requests eliminates
// repeat Supabase roundtrips. Invalidation happens via revalidateTag("settings")
// from the admin settings save actions.

export const getBookingHoldMinutes = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("bookingHoldMinutes", { minutes: 15 });
    return Math.max(1, Math.min(v.minutes ?? 15, 120));
  },
  ["booking-hold-minutes"],
  { revalidate: 60, tags: ["settings"] },
);

export const getBookingResumeHours = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("bookingResumeHours", { hours: 24 });
    return Math.max(1, Math.min(v.hours ?? 24, 720));
  },
  ["booking-resume-hours"],
  { revalidate: 60, tags: ["settings"] },
);

export const getOneWayFeeCents = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("oneWayFee", { amountCents: 7500 });
    return Math.max(0, v.amountCents ?? 7500);
  },
  ["one-way-fee"],
  { revalidate: 60, tags: ["settings"] },
);

export const getGstRate = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("tax", { gstRate: 0.15 });
    return Math.max(0, Math.min(v.gstRate ?? 0.15, 0.5));
  },
  ["gst-rate"],
  { revalidate: 60, tags: ["settings"] },
);

export const getMinDriverAge = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("minDriverAge", { years: 20 });
    return Math.max(16, Math.min(v.years ?? 20, 30));
  },
  ["min-driver-age"],
  { revalidate: 60, tags: ["settings"] },
);

export const getMaxBookingWindowDays = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("maxBookingWindowDays", { days: 365 });
    return Math.max(1, Math.min(v.days ?? 365, 730));
  },
  ["max-booking-window"],
  { revalidate: 60, tags: ["settings"] },
);

export const getSearchTimeRange = unstable_cache(
  async (): Promise<{ min: string; max: string }> => {
    const [minV, maxV] = await Promise.all([
      getSetting("searchTimeMin", { time: "05:00" }),
      getSetting("searchTimeMax", { time: "23:00" }),
    ]);
    const valid = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    return {
      min: valid(minV.time) ? minV.time : "05:00",
      max: valid(maxV.time) ? maxV.time : "23:00",
    };
  },
  ["search-time-range"],
  { revalidate: 60, tags: ["settings"] },
);

export type CancellationTier = {
  minHoursBefore: number;
  refundPercent: number;
  label: string;
};

export const getCancellationPolicy = unstable_cache(
  async (): Promise<{ tiers: CancellationTier[] }> => {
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
  },
  ["cancellation-policy"],
  { revalidate: 60, tags: ["settings"] },
);

export const getQuoteValidityDays = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("quoteValidityDays", { days: 7 });
    return Math.max(1, Math.min(v.days ?? 7, 90));
  },
  ["quote-validity-days"],
  { revalidate: 60, tags: ["settings"] },
);

export type BusinessInfo = {
  name: string;
  gstNumber: string;
  email: string;
  phone: string;
  ownerEmail: string;
};

export const getBusinessInfo = unstable_cache(
  async (): Promise<BusinessInfo> => {
    const v = await getSetting<Partial<BusinessInfo>>("business", {});
    return {
      name: v.name ?? "",
      gstNumber: v.gstNumber ?? "",
      email: v.email ?? "",
      phone: v.phone ?? "",
      ownerEmail: v.ownerEmail ?? "",
    };
  },
  ["business-info"],
  { revalidate: 60, tags: ["settings"] },
);

export async function getOwnerEmail(): Promise<string | null> {
  const b = await getBusinessInfo();
  return b.ownerEmail || null;
}

export const getBookingBufferMinutes = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("bookingBufferMinutes", { minutes: 60 });
    return Math.max(0, Math.min(v.minutes ?? 60, 480));
  },
  ["booking-buffer-minutes"],
  { revalidate: 60, tags: ["settings"] },
);

export const getGracePeriodMinutes = unstable_cache(
  async (): Promise<number> => {
    const v = await getSetting("gracePeriodMinutes", { minutes: 59 });
    return Math.max(0, Math.min(v.minutes ?? 59, 240));
  },
  ["grace-period-minutes"],
  { revalidate: 60, tags: ["settings"] },
);

// -- Per-request caches (harmless layering on top of cross-request) --
export const getBusinessInfoCached = cache(getBusinessInfo);
export const getGstRateCached = cache(getGstRate);

// Human-friendly description of a tier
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

export const getSmsSettings = unstable_cache(
  async (): Promise<SmsSettings> => {
    const v = await getSetting<Partial<SmsSettings>>("smsSettings", {});
    return {
      pickupEnabled: v.pickupEnabled ?? true,
      pickupHoursBefore: Math.max(1, Math.min(v.pickupHoursBefore ?? 24, 72)),
      pickupTemplate: v.pickupTemplate ?? SMS_DEFAULT_PICKUP_TEMPLATE,
      returnEnabled: v.returnEnabled ?? true,
      returnHoursBefore: Math.max(1, Math.min(v.returnHoursBefore ?? 4, 72)),
      returnTemplate: v.returnTemplate ?? SMS_DEFAULT_RETURN_TEMPLATE,
    };
  },
  ["sms-settings"],
  { revalidate: 60, tags: ["settings"] },
);

export const SMS_DEFAULT_PICKUP = SMS_DEFAULT_PICKUP_TEMPLATE;
export const SMS_DEFAULT_RETURN = SMS_DEFAULT_RETURN_TEMPLATE;

// -- Batch 2b: Pay Later + reservation + notification settings --

export type ReservationSettings = {
  depositPercent: number;         // 0-100
  reservationExpiryHours: number; // 1-168
  strictReservationMode: boolean; // if true, Reserved blocks Reserved
};

export type CancellationRefundSettings = {
  autoRefundOnCustomerCancel: boolean;
};

export async function getCancellationRefundSettings(): Promise<CancellationRefundSettings> {
  const v = await getSetting<Partial<CancellationRefundSettings>>("cancellationRefundSettings", {});
  return {
    autoRefundOnCustomerCancel: v.autoRefundOnCustomerCancel ?? false,
  };
}

export async function getReservationSettings(): Promise<ReservationSettings> {
  const v = await getSetting<Partial<ReservationSettings>>("reservationSettings", {});
  return {
    depositPercent: Math.max(0, Math.min(v.depositPercent ?? 20, 100)),
    reservationExpiryHours: Math.max(1, Math.min(v.reservationExpiryHours ?? 24, 168)),
    strictReservationMode: v.strictReservationMode ?? false,
  };
}

export type QuietHours = { start: string; end: string };

export async function getNotificationQuietHours(): Promise<QuietHours> {
  const v = await getSetting<Partial<QuietHours>>("notificationQuietHours", {
    start: "21:00",
    end: "07:00",
  });
  const valid = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  return {
    start: valid(v.start ?? "21:00") ? v.start! : "21:00",
    end: valid(v.end ?? "07:00") ? v.end! : "07:00",
  };
}

// Priority notification types bypass quiet hours (send immediately, even at 3am)
/**
 * Returns the "free cancellation window" (hours before pickup) derived from
 * the current cancellation policy - the highest tier where refund is 100%.
 * Returns null if no such tier exists (e.g. all tiers are partial-refund).
 *
 * Use this in marketing copy so admin policy changes propagate automatically.
 */
export async function getFreeCancellationHours(): Promise<number | null> {
  const policy = await getCancellationPolicy();
  const freeTier = [...policy.tiers]
    .filter((t) => t.refundPercent === 100)
    .sort((a, b) => b.minHoursBefore - a.minHoursBefore)[0];
  return freeTier?.minHoursBefore ?? null;
}

export const NOTIFICATION_PRIORITY_TYPES = new Set<string>([
  "refund_pending_review",
  "customer_cancelled",
  "refund_issued",
  "double_booking_conflict",
]);

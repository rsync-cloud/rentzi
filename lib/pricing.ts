import { prisma } from "@/lib/prisma";
import { computeOutOfHoursFee } from "@/lib/business-hours";
import { getDiscountRule, computeDiscountAmount, getLengthDiscountTiers, type LengthTier } from "@/lib/discounts";
import { getGstRate, getGracePeriodMinutes } from "@/lib/settings";

export type PricingExtras = { extraId: string; quantity: number }[];

export type PricingInput = {
  vehicle: { dailyRate: number; oneWayEligible: boolean };
  pickupDate: Date;
  returnDate: Date;
  pickupLocationId: string;
  returnLocationId: string;
  pickupLocationName: string;
  returnLocationName: string;
  insuranceTierId: string | null;
  extras: PricingExtras;
  promoCode: string | null;
  customerId: string | null;
  hasSecondDriver: boolean;
  now: Date;
};

export type CandidateDiscount = {
  kind: "Length" | "EarlyBird" | "LastMinute" | "Promo";
  label: string;
  amount: number; // cents off base
};

export type PricingResult = {
  days: number;
  baseAmount: number;
  // Single winner (or none)
  appliedDiscountKind: "Length" | "EarlyBird" | "LastMinute" | "Promo" | null;
  appliedDiscountLabel: string | null;
  appliedDiscountAmount: number;
  // All candidates for context (not shown to customer, useful for admin/debug)
  candidateDiscounts: CandidateDiscount[];
  // Legacy fields (kept for API/UI compatibility)
  lengthDiscount: number;   // 0 unless Length is the winner
  promoDiscount: number;    // 0 unless Promo is the winner
  promoValid: boolean;
  promoError?: string;
  // Line items
  extrasAmount: number;
  additionalDriverAmount: number;
  insuranceAmount: number;
  oneWayFee: number;
  outOfHoursFee: number;
  outOfHoursPickup: boolean;
  outOfHoursReturn: boolean;
  subtotal: number;
  gstAmount: number;
  total: number;
  breakdown: { label: string; amount: number }[];
};

const GRACE_MINUTES = 59; // NZ car rental standard: up to 1h grace before next day

export function computeDays(
  pickup: Date,
  ret: Date,
  graceMinutes: number = GRACE_MINUTES,
): number {
  const ms = ret.getTime() - pickup.getTime();
  // Subtract grace period before rounding - so 24h 15min = still 1 day
  const afterGrace = Math.max(0, ms - graceMinutes * 60_000);
  return Math.max(1, Math.ceil(afterGrace / 86_400_000));
}

function lengthTierForDays(days: number, tiers: LengthTier[]): LengthTier | null {
  const applicable = tiers
    .filter((t) => days >= t.minDays)
    .sort((a, b) => b.minDays - a.minDays);
  return applicable[0] ?? null;
}

export async function computePricing(input: PricingInput): Promise<PricingResult> {
  const graceMinutes = await getGracePeriodMinutes();
  const days = computeDays(input.pickupDate, input.returnDate, graceMinutes);
  const baseAmount = input.vehicle.dailyRate * days;

  // ── Candidates - every discount computes on baseAmount, no compounding ──
  const candidates: CandidateDiscount[] = [];
  let promoValid = false;
  let promoError: string | undefined;

  // 1. Length
  const lengthTiers = await getLengthDiscountTiers();
  const lengthTier = lengthTierForDays(days, lengthTiers);
  if (lengthTier) {
    const amt = computeDiscountAmount(
      { type: lengthTier.type, value: lengthTier.value },
      baseAmount,
    );
    if (amt > 0) {
      const detail =
        lengthTier.type === "Percent"
          ? `Length discount (${lengthTier.value}% for ${days}+ days)`
          : `Length discount ($${(lengthTier.value / 100).toFixed(2)} for ${days}+ days)`;
      candidates.push({ kind: "Length", label: detail, amount: amt });
    }
  }

  // 2. Early-bird
  const hoursAhead = (input.pickupDate.getTime() - input.now.getTime()) / 3_600_000;
  const daysAhead = hoursAhead / 24;
  const earlyBirdRule = await getDiscountRule("EarlyBird");
  if (
    earlyBirdRule.active &&
    earlyBirdRule.config &&
    daysAhead >= (earlyBirdRule.config.minDaysAhead ?? 30)
  ) {
    const amt = computeDiscountAmount(earlyBirdRule.config, baseAmount);
    if (amt > 0) {
      const detail =
        earlyBirdRule.config.type === "Percent"
          ? `Early-bird discount (${earlyBirdRule.config.value}%)`
          : `Early-bird discount ($${(earlyBirdRule.config.value / 100).toFixed(2)})`;
      candidates.push({ kind: "EarlyBird", label: detail, amount: amt });
    }
  }

  // 3. Last-minute
  const lastMinuteRule = await getDiscountRule("LastMinute");
  if (
    lastMinuteRule.active &&
    lastMinuteRule.config &&
    hoursAhead > 0 &&
    hoursAhead <= (lastMinuteRule.config.maxHoursBefore ?? 48)
  ) {
    const amt = computeDiscountAmount(lastMinuteRule.config, baseAmount);
    if (amt > 0) {
      const detail =
        lastMinuteRule.config.type === "Percent"
          ? `Last-minute discount (${lastMinuteRule.config.value}%)`
          : `Last-minute discount ($${(lastMinuteRule.config.value / 100).toFixed(2)})`;
      candidates.push({ kind: "LastMinute", label: detail, amount: amt });
    }
  }

  // 4. Promo
  if (input.promoCode) {
    const promo = await prisma.promoCode.findUnique({
      where: { code: input.promoCode.toUpperCase() },
    });
    if (!promo) {
      promoError = "Promo code not found.";
    } else if (!promo.active) {
      promoError = "Promo code is not active.";
    } else if (promo.startDate && input.now < promo.startDate) {
      promoError = "Promo code is not yet active.";
    } else if (promo.endDate && input.now > promo.endDate) {
      promoError = "Promo code has expired.";
    } else if (promo.minDays && days < promo.minDays) {
      promoError = `Minimum ${promo.minDays} days required.`;
    } else if (promo.minSpend && baseAmount < promo.minSpend) {
      promoError = "Booking value below minimum.";
    } else {
      const total = await prisma.promoRedemption.count({ where: { promoCodeId: promo.id } });
      if (promo.totalLimit && total >= promo.totalLimit) {
        promoError = "Promo code reached usage limit.";
      } else if (promo.perCustomerLimit && input.customerId) {
        const mine = await prisma.promoRedemption.count({
          where: { promoCodeId: promo.id, customerId: input.customerId },
        });
        if (mine >= promo.perCustomerLimit) {
          promoError = "You've used this code maximum times.";
        }
      }

      if (!promoError) {
        promoValid = true;
        const amt =
          promo.type === "Percent"
            ? Math.round((baseAmount * promo.value) / 100)
            : Math.min(promo.value, baseAmount);
        if (amt > 0) {
          const detail =
            promo.type === "Percent"
              ? `Promo ${promo.code} (${promo.value}%)`
              : `Promo ${promo.code} ($${(promo.value / 100).toFixed(2)})`;
          candidates.push({ kind: "Promo", label: detail, amount: amt });
        }
      }
    }
  }

  // ── Pick highest - one winner, never stack ──
  candidates.sort((a, b) => b.amount - a.amount);
  const winner = candidates[0];
  const appliedDiscountKind = winner?.kind ?? null;
  const appliedDiscountLabel = winner?.label ?? null;
  const appliedDiscountAmount = winner?.amount ?? 0;

  // ── Extras ──
  let extrasAmount = 0;
  const breakdown: { label: string; amount: number }[] = [];

  breakdown.push({
    label: `Base rate × ${days} day${days === 1 ? "" : "s"}`,
    amount: baseAmount,
  });

  if (winner) {
    breakdown.push({ label: appliedDiscountLabel!, amount: -appliedDiscountAmount });
  }

  if (input.extras.length > 0) {
    const extraRows = await prisma.extra.findMany({
      where: { id: { in: input.extras.map((e) => e.extraId) }, active: true },
    });
    for (const sel of input.extras) {
      const row = extraRows.find((r) => r.id === sel.extraId);
      if (!row) continue;
      if (row.name === "Additional driver") continue;

      const amt = row.flatPrice
        ? row.flatPrice * sel.quantity
        : (row.pricePerDay ?? 0) * days * sel.quantity;
      extrasAmount += amt;

      // Label breakdown: show what the amount reflects
      // - Flat rate: no multiplier (e.g. "After-hours pickup")
      // - Per-day ×1: "GPS × 3 days"
      // - Per-day ×2+: "GPS × 3 days × 2"
      let label = row.name;
      if (!row.flatPrice) {
        label += ` × ${days} day${days === 1 ? "" : "s"}`;
        if (sel.quantity > 1) label += ` × ${sel.quantity}`;
      } else if (sel.quantity > 1) {
        label += ` × ${sel.quantity}`;
      }

      breakdown.push({ label, amount: amt });
    }
  }

  // Additional driver
  let additionalDriverAmount = 0;
  if (input.hasSecondDriver) {
    const ad = await prisma.extra.findFirst({
      where: { name: "Additional driver", active: true },
    });
    if (ad && ad.pricePerDay) {
      additionalDriverAmount = ad.pricePerDay * days;
      extrasAmount += additionalDriverAmount;
      breakdown.push({
        label: `Additional driver × ${days} day${days === 1 ? "" : "s"}`,
        amount: additionalDriverAmount,
      });
    }
  }

  // Insurance
  let insuranceAmount = 0;
  if (input.insuranceTierId) {
    const tier = await prisma.insuranceTier.findUnique({ where: { id: input.insuranceTierId } });
    if (tier) {
      insuranceAmount = tier.pricePerDay * days;
      if (insuranceAmount > 0) {
        breakdown.push({
          label: `${tier.name} × ${days} day${days === 1 ? "" : "s"}`,
          amount: insuranceAmount,
        });
      }
    }
  }

  // OOH
  const ooh = await computeOutOfHoursFee({
    pickupAt: input.pickupDate,
    returnAt: input.returnDate,
    pickupLocationName: input.pickupLocationName,
    returnLocationName: input.returnLocationName,
  });
  if (ooh.pickupOoh) {
    breakdown.push({
      label: "Out-of-hours pickup fee",
      amount: ooh.feeCents / (ooh.pickupOoh && ooh.returnOoh ? 2 : 1),
    });
  }
  if (ooh.returnOoh) {
    breakdown.push({
      label: "Out-of-hours return fee",
      amount: ooh.feeCents / (ooh.pickupOoh && ooh.returnOoh ? 2 : 1),
    });
  }

  // One-way
  const oneWayFee =
    input.pickupLocationId !== input.returnLocationId && input.vehicle.oneWayEligible ? 7500 : 0;
  if (oneWayFee > 0) breakdown.push({ label: "One-way fee", amount: oneWayFee });

  const subtotal =
    baseAmount -
    appliedDiscountAmount +
    extrasAmount +
    insuranceAmount +
    oneWayFee +
    ooh.feeCents;

  // GST component of a GST-inclusive total.
  // BUGFIX: previous formula (subtotal/11) was for 10% GST. NZ is 15%.
  const gstRate = await getGstRate();
  const gstAmount = Math.round((subtotal * gstRate) / (1 + gstRate));

  return {
    days,
    baseAmount,
    appliedDiscountKind,
    appliedDiscountLabel,
    appliedDiscountAmount,
    candidateDiscounts: candidates,
    lengthDiscount: appliedDiscountKind === "Length" ? appliedDiscountAmount : 0,
    promoDiscount: appliedDiscountKind === "Promo" ? appliedDiscountAmount : 0,
    promoValid,
    promoError,
    extrasAmount,
    additionalDriverAmount,
    insuranceAmount,
    oneWayFee,
    outOfHoursFee: ooh.feeCents,
    outOfHoursPickup: ooh.pickupOoh,
    outOfHoursReturn: ooh.returnOoh,
    subtotal,
    gstAmount,
    total: subtotal,
    breakdown,
  };
}

import { parseStringArray } from "@/lib/json-array";
import { prisma } from "@/lib/prisma";
import { computeOutOfHoursFee } from "@/lib/business-hours";
import { getDiscountRule, computeDiscountAmount, getLengthDiscountTiers, getSpecialDiscountRules, doesSpecialDiscountQualify, type LengthTier, type SpecialDiscountType } from "@/lib/discounts";
import { getGstRate, getGracePeriodMinutes } from "@/lib/settings";

export type PricingExtras = { extraId: string; quantity: number }[];

export type PricingInput = {
  additionalDriverCount?: number;
  vehicle: { dailyRate: number; oneWayEligible: boolean; categorySlug?: string };
  oneWayFeeCents?: number;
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
  kind: "Length" | "EarlyBird" | "LastMinute" | "Promo" | SpecialDiscountType;
  label: string;
  amount: number;
};

export type PricingResult = {
  days: number;
  baseAmount: number;
  appliedDiscountKind: "Length" | "EarlyBird" | "LastMinute" | "Promo" | SpecialDiscountType | null;
  appliedDiscountLabel: string | null;
  appliedDiscountAmount: number;
  candidateDiscounts: CandidateDiscount[];
  lengthDiscount: number;
  promoDiscount: number;
  promoValid: boolean;
  promoError?: string;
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

const GRACE_MINUTES = 59;

export function computeDays(
  pickup: Date,
  ret: Date,
  graceMinutes: number = GRACE_MINUTES,
): number {
  const ms = ret.getTime() - pickup.getTime();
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

  // === 1. Compute extras + insurance FIRST (needed for promo minSpend check) ===
  let extrasAmount = 0;
  const extrasBreakdown: { label: string; amount: number }[] = [];

  if (input.extras.length > 0) {
    const extraRows = await prisma.extra.findMany({
      where: { id: { in: input.extras.map((e) => e.extraId) }, active: true },
    });
    for (const sel of input.extras) {
      const row = extraRows.find((r) => r.id === sel.extraId);
      if (!row) continue;
      // "Additional driver" is handled via hasSecondDriver flag.
      // "After-hours pickup / drop-off" (and legacy "After-hours pickup") is
      // auto-computed from branch hours via computeOutOfHoursFee.
      if (row.name === "Additional driver") continue;
      if (row.name === "After-hours pickup / drop-off" || row.name === "After-hours pickup") continue;

      const hours = Math.max(
        1,
        Math.ceil((input.returnDate.getTime() - input.pickupDate.getTime()) / 3_600_000),
      );

      let amt = 0;
      let label = row.name;
      if (row.flatPrice !== null && row.flatPrice !== undefined) {
        amt = row.flatPrice * sel.quantity;
        if (sel.quantity > 1) label += ` x ${sel.quantity}`;
      } else if (row.pricePerHour !== null && row.pricePerHour !== undefined) {
        amt = row.pricePerHour * hours * sel.quantity;
        label += ` x ${hours} hr${hours === 1 ? "" : "s"}`;
        if (sel.quantity > 1) label += ` x ${sel.quantity}`;
      } else {
        amt = (row.pricePerDay ?? 0) * days * sel.quantity;
        label += ` x ${days} day${days === 1 ? "" : "s"}`;
        if (sel.quantity > 1) label += ` x ${sel.quantity}`;
      }
      extrasAmount += amt;
      extrasBreakdown.push({ label, amount: amt });
    }
  }

  const driverCount = Math.max(
    0,
    Math.min(
      5,
      typeof input.additionalDriverCount === "number" && Number.isFinite(input.additionalDriverCount)
        ? Math.round(input.additionalDriverCount)
        : input.hasSecondDriver
          ? 1
          : 0,
    ),
  );
  let additionalDriverAmount = 0;
  if (driverCount > 0) {
    const ad = await prisma.extra.findFirst({
      where: { name: "Additional driver", active: true },
    });
    if (ad && ad.pricePerDay) {
      additionalDriverAmount = ad.pricePerDay * days * driverCount;
      extrasAmount += additionalDriverAmount;
      extrasBreakdown.push({
        label: `Additional driver${driverCount > 1 ? ` x ${driverCount}` : ""} (${days}d)`,
        amount: additionalDriverAmount,
      });
    }
  }

  let insuranceAmount = 0;
  let insuranceLabel: string | null = null;
  if (input.insuranceTierId) {
    const tier = await prisma.insuranceTier.findUnique({ where: { id: input.insuranceTierId } });
    if (tier) {
      insuranceAmount = tier.pricePerDay * days;
      if (insuranceAmount > 0) {
        insuranceLabel = `${tier.name} x ${days} day${days === 1 ? "" : "s"}`;
      }
    }
  }

  // Discountable subtotal: base + extras + insurance
  // Excludes OOH and one-way (pass-through fees, not shopping decisions)
  const discountableSubtotal = baseAmount + extrasAmount + insuranceAmount;

  // === 2. Candidate discounts (all computed on baseAmount) ===
  const candidates: CandidateDiscount[] = [];
  let promoValid = false;
  let promoError: string | undefined;

  // 2a. Length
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

  // 2b. Early-bird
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

  // 2c. Last-minute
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

  // 2c-bis. Special discounts (2x BookingWindow, 2x DayOfWeek, 2x PickupSeason)
  const specialRules = await getSpecialDiscountRules();
  for (const rule of specialRules) {
    if (
      doesSpecialDiscountQualify(rule, {
        now: input.now,
        pickupDate: input.pickupDate,
        returnDate: input.returnDate,
      })
    ) {
      const amt = computeDiscountAmount(rule.config, baseAmount);
      if (amt > 0) {
        const detail =
          rule.config.type === "Percent"
            ? `${rule.config.title} (${rule.config.value}%)`
            : `${rule.config.title} (${(rule.config.value / 100).toFixed(2)})`;
        candidates.push({ kind: rule.slotType, label: detail, amount: amt });
      }
    }
  }

  // 2d. Promo — minSpend now compares to discountableSubtotal (base + extras + insurance)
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
    } else if (promo.minSpend && discountableSubtotal < promo.minSpend) {
      promoError = "Booking value below minimum.";
    } else if (
      promo.eligibleLocations.length > 0 &&
      !promo.eligibleLocations.includes(input.pickupLocationName)
    ) {
      promoError = `This promo is only valid for ${parseStringArray(promo.eligibleLocations).join(" or ")} pickups.`;
    } else if (promo.eligibleCategories.length > 0) {
      // Fail closed if we don't know the category slug
      if (!input.vehicle.categorySlug) {
        promoError = "Unable to verify promo eligibility. Please contact us.";
      } else if (!promo.eligibleCategories.includes(input.vehicle.categorySlug)) {
        promoError = "This promo is not valid for the selected vehicle category.";
      }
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

  // === 3. Winner (one, never stacked) ===
  candidates.sort((a, b) => b.amount - a.amount);
  const winner = candidates[0];
  const appliedDiscountKind = winner?.kind ?? null;
  const appliedDiscountLabel = winner?.label ?? null;
  const appliedDiscountAmount = winner?.amount ?? 0;

  // === 4. Non-discountable fees ===
  const ooh = await computeOutOfHoursFee({
    pickupAt: input.pickupDate,
    returnAt: input.returnDate,
    pickupLocationName: input.pickupLocationName,
    returnLocationName: input.returnLocationName,
  });

  const DEFAULT_ONE_WAY_FEE_CENTS = 7500;
  const oneWayFeeCents = input.oneWayFeeCents ?? DEFAULT_ONE_WAY_FEE_CENTS;
  const oneWayFee =
    input.pickupLocationId !== input.returnLocationId && input.vehicle.oneWayEligible
      ? oneWayFeeCents
      : 0;

  // === 5. Total ===
  const subtotal =
    baseAmount -
    appliedDiscountAmount +
    extrasAmount +
    insuranceAmount +
    oneWayFee +
    ooh.feeCents;

  const gstRate = await getGstRate();
  const gstAmount = Math.round((subtotal * gstRate) / (1 + gstRate));

  // === 6. Breakdown (ordered) ===
  const breakdown: { label: string; amount: number }[] = [];
  breakdown.push({
    label: `Base rate x ${days} day${days === 1 ? "" : "s"}`,
    amount: baseAmount,
  });
  if (winner) {
    breakdown.push({ label: appliedDiscountLabel!, amount: -appliedDiscountAmount });
  }
  for (const item of extrasBreakdown) breakdown.push(item);
  if (insuranceAmount > 0 && insuranceLabel) {
    breakdown.push({ label: insuranceLabel, amount: insuranceAmount });
  }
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
  if (oneWayFee > 0) breakdown.push({ label: "One-way fee", amount: oneWayFee });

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

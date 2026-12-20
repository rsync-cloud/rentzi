"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";
import { Prisma } from "@prisma/client";

const ruleSchema = z.object({
  type: z.enum(["EarlyBird", "LastMinute"]),
  active: z.boolean(),
  discountType: z.enum(["Fixed", "Percent"]),
  value: z.number().min(0),
  maxHoursBefore: z.number().int().min(1).max(240).optional(),
  minDaysAhead: z.number().int().min(1).max(365).optional(),
});

export async function saveDiscountRuleAction(input: {
  type: "EarlyBird" | "LastMinute";
  active: boolean;
  discountType: "Fixed" | "Percent";
  value: number; // cents if Fixed, 0-100 if Percent
  maxHoursBefore?: number;
  minDaysAhead?: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  if (d.discountType === "Percent" && d.value > 100) {
    return { ok: false, error: "Percentage cannot exceed 100%." };
  }

  const existing = await prisma.discountRule.findFirst({ where: { type: d.type } });

  const configJson: Record<string, unknown> = { type: d.discountType, value: d.value };
  if (d.type === "LastMinute") configJson.maxHoursBefore = d.maxHoursBefore ?? 48;
  if (d.type === "EarlyBird") configJson.minDaysAhead = d.minDaysAhead ?? 30;

  const jsonValue = configJson as Prisma.InputJsonValue;

  if (existing) {
    await prisma.discountRule.update({
      where: { id: existing.id },
      data: { active: d.active, configJson: jsonValue },
    });
  } else {
    await prisma.discountRule.create({
      data: { type: d.type, active: d.active, configJson: jsonValue },
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: `settings.discount_${d.type.toLowerCase()}_update`,
    entity: "DiscountRule",
    entityId: existing?.id ?? d.type,
    before: existing ? { active: existing.active, configJson: existing.configJson } : null,
    after: { active: d.active, configJson: jsonValue },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

const lengthTierSchema = z.object({
  minDays: z.number().int().min(1).max(365),
  type: z.enum(["Fixed", "Percent"]),
  value: z.number().min(0),
});

const lengthRuleSchema = z.object({
  active: z.boolean(),
  tiers: z.array(lengthTierSchema),
});

export async function saveLengthDiscountAction(input: {
  active: boolean;
  tiers: { minDays: number; type: "Fixed" | "Percent"; value: number }[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = lengthRuleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  for (const tier of d.tiers) {
    if (tier.type === "Percent" && tier.value > 100) {
      return { ok: false, error: `Tier ${tier.minDays}+ days: percentage cannot exceed 100%.` };
    }
  }

  // Sort by minDays ascending
  const tiers = [...d.tiers].sort((a, b) => a.minDays - b.minDays);

  const existing = await prisma.discountRule.findFirst({ where: { type: "Length" } });
  const jsonValue = { tiers } as unknown as Prisma.InputJsonValue;

  if (existing) {
    await prisma.discountRule.update({
      where: { id: existing.id },
      data: { active: d.active, configJson: jsonValue },
    });
  } else {
    await prisma.discountRule.create({
      data: { type: "Length", active: d.active, configJson: jsonValue },
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.discount_length_update",
    entity: "DiscountRule",
    entityId: existing?.id ?? "Length",
    before: existing ? { active: existing.active, configJson: existing.configJson } : null,
    after: { active: d.active, configJson: jsonValue },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

import {
  SPECIAL_DISCOUNT_TYPES,
  parseIsoDateParts,
  type SpecialDiscountType,
  type DayOfWeekScope,
} from "@/lib/discounts";

function toTitleCase(input: string): string {
  return input.trim().replace(/\s+/g, " ").split(" ").map((w) => (w ? w[0].toUpperCase() + w.slice(1) : "")).join(" ");
}

const specialDiscountSchema = z.object({
  slotType: z.enum(SPECIAL_DISCOUNT_TYPES),
  active: z.boolean(),
  title: z.string().trim().min(1, "Title is required.").max(80, "Title must be 80 characters or fewer."),
  discountType: z.enum(["Fixed", "Percent"]),
  value: z.number().finite().min(0),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  days: z.array(z.number().int().min(0).max(6)).optional(),
  scope: z.enum(["pickup", "return", "both"]).optional(),
});

export async function saveSpecialDiscountAction(input: {
  slotType: SpecialDiscountType;
  active: boolean;
  title: string;
  discountType: "Fixed" | "Percent";
  value: number;
  startDate?: string;
  endDate?: string;
  days?: number[];
  scope?: DayOfWeekScope;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = specialDiscountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  if (d.discountType === "Percent" && d.value > 100) {
    return { ok: false, error: "Percentage cannot exceed 100%." };
  }
  if (d.discountType === "Fixed" && !Number.isInteger(d.value)) {
    return { ok: false, error: "Fixed discount must be stored in whole cents." };
  }

  const isBookingWindow = d.slotType === "BookingWindow1" || d.slotType === "BookingWindow2";
  const isPickupSeason = d.slotType === "PickupSeason1" || d.slotType === "PickupSeason2";
  const isDayOfWeek = d.slotType === "DayOfWeek1" || d.slotType === "DayOfWeek2";

  const configJson: Record<string, unknown> = {
    title: toTitleCase(d.title),
    type: d.discountType,
    value: d.value,
  };

  if (isBookingWindow || isPickupSeason) {
    if (d.active || d.startDate || d.endDate) {
      if (!parseIsoDateParts(d.startDate) || !parseIsoDateParts(d.endDate)) {
        return { ok: false, error: "Please provide valid Start and End dates (YYYY-MM-DD)." };
      }
      if (isBookingWindow && d.startDate! > d.endDate!) {
        return { ok: false, error: "Booking Window end date cannot be before start date." };
      }
    }
    configJson.startDate = d.startDate ?? "";
    configJson.endDate = d.endDate ?? "";
  }

  if (isDayOfWeek) {
    const uniqueDays = [...new Set(d.days ?? [])].sort((a, b) => a - b);
    if (d.active && uniqueDays.length === 0) {
      return { ok: false, error: "Select at least one active day of the week." };
    }
    configJson.days = uniqueDays;
    configJson.scope = d.scope ?? "both";
  }

  const existing = await prisma.discountRule.findFirst({ where: { type: d.slotType } });
  const jsonValue = configJson as Prisma.InputJsonValue;

  if (existing) {
    await prisma.discountRule.update({
      where: { id: existing.id },
      data: { active: d.active, configJson: jsonValue },
    });
  } else {
    await prisma.discountRule.create({
      data: { type: d.slotType, active: d.active, configJson: jsonValue },
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: `settings.discount_${d.slotType.toLowerCase()}_update`,
    entity: "DiscountRule",
    entityId: existing?.id ?? d.slotType,
    before: existing ? { active: existing.active, configJson: existing.configJson } : null,
    after: { active: d.active, configJson: jsonValue },
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  revalidatePath("/");
  revalidatePath("/search");
  return { ok: true };
}

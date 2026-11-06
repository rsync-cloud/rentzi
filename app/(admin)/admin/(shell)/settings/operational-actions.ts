"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({
  bookingHoldMinutes: z.number().int().min(1).max(120),
  bookingResumeHours: z.number().int().min(1).max(720),
  oneWayFeeCents: z.number().int().min(0).max(1_000_000),
  minDriverAge: z.number().int().min(16).max(30),
  maxBookingWindowDays: z.number().int().min(1).max(730),
  searchTimeMin: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:MM format"),
  searchTimeMax: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:MM format"),
  bookingBufferMinutes: z.number().int().min(0).max(480),
  gracePeriodMinutes: z.number().int().min(0).max(240),
  depositPercent: z.number().int().min(0).max(100),
  reservationExpiryHours: z.number().int().min(1).max(168),
  strictReservationMode: z.boolean(),
  autoRefundOnCustomerCancel: z.boolean(),
});

export async function saveOperationalSettingsAction(input: {
  bookingHoldMinutes: number;
  bookingResumeHours: number;
  oneWayFeeCents: number;
  minDriverAge: number;
  maxBookingWindowDays: number;
  searchTimeMin: string;
  searchTimeMax: string;
  bookingBufferMinutes: number;
  gracePeriodMinutes: number;
  depositPercent: number;
  reservationExpiryHours: number;
  strictReservationMode: boolean;
  autoRefundOnCustomerCancel: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  if (d.bookingResumeHours * 60 <= d.bookingHoldMinutes) {
    return { ok: false, error: "Resume link expiry must be longer than hold time." };
  }

  if (d.searchTimeMin >= d.searchTimeMax) {
    return {
      ok: false,
      error: `Latest allowed time (${d.searchTimeMax}) must be later than earliest allowed time (${d.searchTimeMin}).`,
    };
  }

  const keys = [
    "bookingHoldMinutes",
    "bookingResumeHours",
    "oneWayFee",
    "minDriverAge",
    "maxBookingWindowDays",
    "searchTimeMin",
    "searchTimeMax",
    "bookingBufferMinutes",
    "gracePeriodMinutes",
    "reservationSettings",
    "cancellationRefundSettings",
  ] as const;
  const before = await prisma.setting.findMany({ where: { key: { in: [...keys] } } });

  await prisma.$transaction([
    prisma.setting.upsert({
      where: { key: "bookingHoldMinutes" },
      update: { valueJson: { minutes: d.bookingHoldMinutes } },
      create: { key: "bookingHoldMinutes", valueJson: { minutes: d.bookingHoldMinutes } },
    }),
    prisma.setting.upsert({
      where: { key: "bookingResumeHours" },
      update: { valueJson: { hours: d.bookingResumeHours } },
      create: { key: "bookingResumeHours", valueJson: { hours: d.bookingResumeHours } },
    }),
    prisma.setting.upsert({
      where: { key: "oneWayFee" },
      update: { valueJson: { amountCents: d.oneWayFeeCents } },
      create: { key: "oneWayFee", valueJson: { amountCents: d.oneWayFeeCents } },
    }),
    prisma.setting.upsert({
      where: { key: "minDriverAge" },
      update: { valueJson: { years: d.minDriverAge } },
      create: { key: "minDriverAge", valueJson: { years: d.minDriverAge } },
    }),
    prisma.setting.upsert({
      where: { key: "maxBookingWindowDays" },
      update: { valueJson: { days: d.maxBookingWindowDays } },
      create: { key: "maxBookingWindowDays", valueJson: { days: d.maxBookingWindowDays } },
    }),
    prisma.setting.upsert({
      where: { key: "searchTimeMin" },
      update: { valueJson: { time: d.searchTimeMin } },
      create: { key: "searchTimeMin", valueJson: { time: d.searchTimeMin } },
    }),
    prisma.setting.upsert({
      where: { key: "searchTimeMax" },
      update: { valueJson: { time: d.searchTimeMax } },
      create: { key: "searchTimeMax", valueJson: { time: d.searchTimeMax } },
    }),
    prisma.setting.upsert({
      where: { key: "bookingBufferMinutes" },
      update: { valueJson: { minutes: d.bookingBufferMinutes } },
      create: { key: "bookingBufferMinutes", valueJson: { minutes: d.bookingBufferMinutes } },
    }),
    prisma.setting.upsert({
      where: { key: "gracePeriodMinutes" },
      update: { valueJson: { minutes: d.gracePeriodMinutes } },
      create: { key: "gracePeriodMinutes", valueJson: { minutes: d.gracePeriodMinutes } },
    }),
    prisma.setting.upsert({
      where: { key: "reservationSettings" },
      update: {
        valueJson: {
          depositPercent: d.depositPercent,
          reservationExpiryHours: d.reservationExpiryHours,
          strictReservationMode: d.strictReservationMode,
        },
      },
      create: {
        key: "reservationSettings",
        valueJson: {
          depositPercent: d.depositPercent,
          reservationExpiryHours: d.reservationExpiryHours,
          strictReservationMode: d.strictReservationMode,
        },
      },
    }),
    prisma.setting.upsert({
      where: { key: "cancellationRefundSettings" },
      update: { valueJson: { autoRefundOnCustomerCancel: d.autoRefundOnCustomerCancel } },
      create: { key: "cancellationRefundSettings", valueJson: { autoRefundOnCustomerCancel: d.autoRefundOnCustomerCancel } },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.operational_update",
    entity: "Setting",
    entityId: "operational",
    before: before.map((b) => ({ key: b.key, value: b.valueJson })),
    after: d,
  });

  revalidateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";

const hoursSchema = z.record(
  z.string(),
  z.record(
    z.enum(["mon","tue","wed","thu","fri","sat","sun"]),
    z.tuple([z.string().regex(/^\d{2}:\d{2}$/), z.string().regex(/^\d{2}:\d{2}$/)]),
  ),
);

export async function saveBusinessSettingsAction(input: {
  businessHours: Record<string, unknown>;
  outOfHoursFeeCents: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsedHours = hoursSchema.safeParse(input.businessHours);
  if (!parsedHours.success) {
    return { ok: false, error: "Invalid business hours format." };
  }
  if (!Number.isInteger(input.outOfHoursFeeCents) || input.outOfHoursFeeCents < 0) {
    return { ok: false, error: "Fee must be a non-negative integer (in cents)." };
  }

  const [beforeHours, beforeFee] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "businessHours" } }),
    prisma.setting.findUnique({ where: { key: "outOfHoursFee" } }),
  ]);

  await prisma.$transaction([
    prisma.setting.upsert({
      where: { key: "businessHours" },
      update: { valueJson: parsedHours.data as unknown as object },
      create: { key: "businessHours", valueJson: parsedHours.data as unknown as object },
    }),
    prisma.setting.upsert({
      where: { key: "outOfHoursFee" },
      update: { valueJson: { amountCents: input.outOfHoursFeeCents } },
      create: { key: "outOfHoursFee", valueJson: { amountCents: input.outOfHoursFeeCents } },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.business_hours_update",
    entity: "Setting",
    entityId: "businessHours",
    before: { hours: beforeHours?.valueJson, fee: beforeFee?.valueJson },
    after: { hours: parsedHours.data, fee: { amountCents: input.outOfHoursFeeCents } },
  });

  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveBusinessHoursAction(input: {
  businessHours: Record<string, unknown>;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = hoursSchema.safeParse(input.businessHours);
  if (!parsed.success) return { ok: false, error: "Invalid business hours format." };

  const before = await prisma.setting.findUnique({ where: { key: "businessHours" } });

  await prisma.setting.upsert({
    where: { key: "businessHours" },
    update: { valueJson: parsed.data as unknown as object },
    create: { key: "businessHours", valueJson: parsed.data as unknown as object },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.business_hours_update",
    entity: "Setting",
    entityId: "businessHours",
    before: { hours: before?.valueJson },
    after: { hours: parsed.data },
  });

  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveOutOfHoursFeeAction(input: {
  amountCents: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  if (!Number.isInteger(input.amountCents) || input.amountCents < 0) {
    return { ok: false, error: "Fee must be a non-negative integer (in cents)." };
  }

  const before = await prisma.setting.findUnique({ where: { key: "outOfHoursFee" } });

  await prisma.setting.upsert({
    where: { key: "outOfHoursFee" },
    update: { valueJson: { amountCents: input.amountCents } },
    create: { key: "outOfHoursFee", valueJson: { amountCents: input.amountCents } },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.ooh_fee_update",
    entity: "Setting",
    entityId: "outOfHoursFee",
    before: { fee: before?.valueJson },
    after: { fee: { amountCents: input.amountCents } },
  });

  revalidatePath("/admin/settings");
  return { ok: true };
}

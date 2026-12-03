"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

const AFTER_HOURS_NAME = "After-hours pickup / drop-off";
const LEGACY_AFTER_HOURS_NAME = "After-hours pickup";
const ADDITIONAL_DRIVER_NAME = "Additional driver";
const RESERVED_NAMES = [ADDITIONAL_DRIVER_NAME, AFTER_HOURS_NAME, LEGACY_AFTER_HOURS_NAME];

type ExtraInput = {
  name: string;
  description: string | null;
  pricePerDay: number | null;
  pricePerHour: number | null;
  flatPrice: number | null;
  sortOrder: number;
  active: boolean;
};

function validate(input: ExtraInput): string | null {
  const name = input.name.trim();
  if (!name || name.length > 60) return "Name must be 1-60 characters.";
  if (input.description && input.description.length > 200) {
    return "Description must be under 200 characters.";
  }
  const modes = [
    input.pricePerDay !== null,
    input.pricePerHour !== null,
    input.flatPrice !== null,
  ].filter(Boolean).length;
  if (modes > 1) {
    return "Choose only one pricing mode: per day, per hour, or flat.";
  }
  if (modes === 0) {
    return "Enter a price.";
  }
  const price = input.pricePerDay ?? input.pricePerHour ?? input.flatPrice ?? 0;
  if (!Number.isInteger(price) || price < 0 || price > 1_000_000) {
    return "Price must be between $0.00 and $10,000.00.";
  }
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return "Sort order must be a positive integer.";
  }
  return null;
}

export async function createExtraAction(
  input: ExtraInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const err = validate(input);
  if (err) return { ok: false, error: err };

  if (RESERVED_NAMES.includes(input.name.trim())) {
    return { ok: false, error: `"${input.name}" is a reserved system extra name.` };
  }

  const exists = await prisma.extra.findUnique({ where: { name: input.name.trim() } });
  if (exists) return { ok: false, error: "An extra with that name already exists." };

  const existingExtras = await prisma.extra.findMany({
    select: { sortOrder: true, active: true, name: true },
  });
  const isPinned = (n: string) =>
    n === ADDITIONAL_DRIVER_NAME ||
    n === AFTER_HOURS_NAME ||
    n === LEGACY_AFTER_HOURS_NAME;
  const activeMaxOrder = existingExtras
    .filter((e) => !isPinned(e.name) && e.active)
    .reduce((max, e) => Math.max(max, e.sortOrder), -1);
  const allMaxOrder = existingExtras.reduce((max, e) => Math.max(max, e.sortOrder), -1);
  const computedSortOrder = input.active
    ? activeMaxOrder + 1
    : Math.max(allMaxOrder + 1, activeMaxOrder + 2);

  const created = await prisma.extra.create({
    data: {
      name: input.name.trim(),
      description: input.description,
      pricePerDay: input.pricePerDay,
      pricePerHour: input.pricePerHour,
      flatPrice: input.flatPrice,
      sortOrder: computedSortOrder,
      active: input.active,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "extra.create",
    entity: "Extra",
    entityId: created.id,
    after: input,
  });

  revalidatePath("/admin/extras");
  revalidatePath("/booking");
  return { ok: true };
}

export async function updateExtraAction(
  id: string,
  input: ExtraInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const err = validate(input);
  if (err) return { ok: false, error: err };

  const extra = await prisma.extra.findUnique({ where: { id } });
  if (!extra) return { ok: false, error: "Extra not found." };

  const isAfterHours =
    extra.name === AFTER_HOURS_NAME || extra.name === LEGACY_AFTER_HOURS_NAME;
  const isAdditionalDriver = extra.name === ADDITIONAL_DRIVER_NAME;
  const isReserved = isAfterHours || isAdditionalDriver;

  const targetName = isAfterHours
    ? AFTER_HOURS_NAME
    : isAdditionalDriver
      ? ADDITIONAL_DRIVER_NAME
      : input.name.trim();

  if (!isReserved && input.name.trim() !== extra.name) {
    const exists = await prisma.extra.findUnique({ where: { name: targetName } });
    if (exists) return { ok: false, error: "An extra with that name already exists." };
  }

  await prisma.extra.update({
    where: { id },
    data: {
      name: targetName,
      description: input.description,
      pricePerDay: input.pricePerDay,
      pricePerHour: input.pricePerHour,
      flatPrice: input.flatPrice,
      sortOrder: isReserved ? extra.sortOrder : input.sortOrder,
      active: isReserved ? extra.active : input.active,
    },
  });

  if (isAfterHours) {
    const feeCents = input.flatPrice ?? input.pricePerDay ?? input.pricePerHour ?? 5000;
    await prisma.setting.upsert({
      where: { key: "outOfHoursFee" },
      update: { valueJson: { amountCents: feeCents } },
      create: { key: "outOfHoursFee", valueJson: { amountCents: feeCents } },
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "extra.update",
    entity: "Extra",
    entityId: id,
    before: {
      name: extra.name,
      pricePerDay: extra.pricePerDay,
      pricePerHour: extra.pricePerHour,
      flatPrice: extra.flatPrice,
      active: extra.active,
    },
    after: { ...input, name: targetName },
  });

  revalidatePath("/admin/extras");
  revalidatePath("/admin/settings");
  revalidatePath("/quote");
  revalidatePath("/booking");
  return { ok: true };
}

export async function reorderExtrasAction(
  orderedIds: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return { ok: false, error: "Invalid extra order." };
  }

  const allExtras = await prisma.extra.findMany({
    select: { id: true, name: true, sortOrder: true, active: true },
  });

  const extraMap = new Map(allExtras.map((e) => [e.id, e]));
  const seen = new Set<string>();
  const finalIds: string[] = [];

  for (const id of orderedIds) {
    if (extraMap.has(id) && !seen.has(id)) {
      seen.add(id);
      finalIds.push(id);
    }
  }
  for (const e of allExtras) {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      finalIds.push(e.id);
    }
  }

  // Keep reserved extras fixed on top, active non-reserved next, inactive at the end
  const isPinnedTop = (name: string) =>
    name === ADDITIONAL_DRIVER_NAME ||
    name === AFTER_HOURS_NAME ||
    name === LEGACY_AFTER_HOURS_NAME;

  const pinned = finalIds.filter((id) => isPinnedTop(extraMap.get(id)!.name));
  const activeMovable = finalIds.filter(
    (id) => !isPinnedTop(extraMap.get(id)!.name) && extraMap.get(id)!.active,
  );
  const inactiveMovable = finalIds.filter(
    (id) => !isPinnedTop(extraMap.get(id)!.name) && !extraMap.get(id)!.active,
  );

  const normalizedOrder = [...pinned, ...activeMovable, ...inactiveMovable];

  await prisma.$transaction(
    normalizedOrder.map((id, idx) =>
      prisma.extra.update({
        where: { id },
        data: { sortOrder: idx },
      }),
    ),
  );

  await writeAuditLog({
    userId: auth.user.id,
    action: "extra.reorder",
    entity: "Extra",
    entityId: normalizedOrder[0] ?? "batch",
    after: { orderedIds: normalizedOrder },
  });

  revalidatePath("/admin/extras");
  revalidatePath("/booking");
  return { ok: true };
}

export async function toggleExtraActiveAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const extra = await prisma.extra.findUnique({ where: { id } });
  if (!extra) return { ok: false, error: "Extra not found." };
  if (RESERVED_NAMES.includes(extra.name)) {
    return { ok: false, error: "Reserved extras cannot be toggled." };
  }

  await prisma.extra.update({ where: { id }, data: { active: !extra.active } });

  await writeAuditLog({
    userId: auth.user.id,
    action: "extra.toggle",
    entity: "Extra",
    entityId: id,
    before: { active: extra.active },
    after: { active: !extra.active },
  });

  revalidatePath("/admin/extras");
  revalidatePath("/booking");
  return { ok: true };
}

export async function deleteExtraAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const extra = await prisma.extra.findUnique({
    where: { id },
    include: { _count: { select: { bookingItems: true } } },
  });
  if (!extra) return { ok: false, error: "Extra not found." };
  if (RESERVED_NAMES.includes(extra.name)) {
    return { ok: false, error: "Reserved extras cannot be deleted." };
  }
  if (extra._count.bookingItems > 0) {
    return {
      ok: false,
      error: `Cannot delete: used in ${extra._count.bookingItems} booking(s). Deactivate instead.`,
    };
  }

  await prisma.extra.delete({ where: { id } });

  await writeAuditLog({
    userId: auth.user.id,
    action: "extra.delete",
    entity: "Extra",
    entityId: id,
    before: {
      name: extra.name,
      pricePerDay: extra.pricePerDay,
      pricePerHour: extra.pricePerHour,
      flatPrice: extra.flatPrice,
    },
  });

  revalidatePath("/admin/extras");
  return { ok: true };
}

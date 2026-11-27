"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

const RESERVED_NAMES = ["Additional driver", "After-hours pickup"];

type ExtraInput = {
  name: string;
  description: string | null;
  pricePerDay: number | null;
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
  if (input.pricePerDay !== null && input.flatPrice !== null) {
    return "Choose either per-day OR flat pricing, not both.";
  }
  if (input.pricePerDay === null && input.flatPrice === null) {
    return "Enter a price.";
  }
  const price = input.pricePerDay ?? input.flatPrice ?? 0;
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
    return { ok: false, error: `"${input.name}" is a reserved name.` };
  }

  const exists = await prisma.extra.findUnique({ where: { name: input.name.trim() } });
  if (exists) return { ok: false, error: "An extra with that name already exists." };

  const created = await prisma.extra.create({
    data: {
      name: input.name.trim(),
      description: input.description,
      pricePerDay: input.pricePerDay,
      flatPrice: input.flatPrice,
      sortOrder: input.sortOrder,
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

  if (RESERVED_NAMES.includes(extra.name)) {
    return { ok: false, error: "Reserved extras cannot be edited." };
  }

  // Prevent renaming to a name already in use
  if (input.name.trim() !== extra.name) {
    const exists = await prisma.extra.findUnique({ where: { name: input.name.trim() } });
    if (exists) return { ok: false, error: "An extra with that name already exists." };
  }

  await prisma.extra.update({
    where: { id },
    data: {
      name: input.name.trim(),
      description: input.description,
      pricePerDay: input.pricePerDay,
      flatPrice: input.flatPrice,
      sortOrder: input.sortOrder,
      active: input.active,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "extra.update",
    entity: "Extra",
    entityId: id,
    before: { name: extra.name, pricePerDay: extra.pricePerDay, flatPrice: extra.flatPrice, active: extra.active },
    after: input,
  });

  revalidatePath("/admin/extras");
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
    before: { name: extra.name, pricePerDay: extra.pricePerDay, flatPrice: extra.flatPrice },
  });

  revalidatePath("/admin/extras");
  return { ok: true };
}

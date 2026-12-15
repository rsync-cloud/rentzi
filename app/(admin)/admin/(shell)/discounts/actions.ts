"use server";

import { serializeStringArray } from "@/lib/json-array";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";

const promoSchema = z
  .object({
    code: z.string().trim().min(2).max(30).transform((v) => v.toUpperCase()),
    type: z.enum(["Fixed", "Percent"]),
    value: z.coerce.number().int().min(1),
    startDate: z.string().optional().or(z.literal("")),
    endDate: z.string().optional().or(z.literal("")),
    totalLimit: z.coerce.number().int().min(0).optional(),
    perCustomerLimit: z.coerce.number().int().min(0).optional(),
    minDays: z.coerce.number().int().min(0).optional(),
    minSpend: z.coerce.number().int().min(0).optional(),
    eligibleLocations: z.array(z.string()).default([]),
    eligibleCategories: z.array(z.string()).default([]),
    active: z.boolean().default(true),
  })
  .refine((d) => d.type !== "Percent" || d.value <= 100, {
    message: "Percent discount cannot exceed 100",
    path: ["value"],
  });

export async function createPromoCodeAction(input: unknown): Promise<
  { ok: true; id: string } | { ok: false; error: string }
> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin required." };

  const parsed = promoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  const d = parsed.data;

  const existing = await prisma.promoCode.findUnique({ where: { code: d.code } });
  if (existing) return { ok: false, error: `Promo code ${d.code} already exists.` };

  const created = await prisma.promoCode.create({
    data: {
      code: d.code,
      type: d.type,
      value: d.value,
      startDate: d.startDate ? new Date(d.startDate) : null,
      endDate: d.endDate ? new Date(d.endDate) : null,
      totalLimit: d.totalLimit || null,
      perCustomerLimit: d.perCustomerLimit || null,
      minDays: d.minDays || null,
      minSpend: d.minSpend || null,
      eligibleLocations: serializeStringArray(d.eligibleLocations),
      eligibleCategories: serializeStringArray(d.eligibleCategories),
      active: d.active,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "promo.create",
    entity: "PromoCode",
    entityId: created.id,
    after: created,
  });

  revalidatePath("/admin/discounts");
  return { ok: true, id: created.id };
}

export async function updatePromoCodeAction(
  id: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin required." };

  const parsed = promoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  const d = parsed.data;

  const before = await prisma.promoCode.findUnique({ where: { id } });
  if (!before) return { ok: false, error: "Not found." };

  // Code collision check if renaming
  if (d.code !== before.code) {
    const clash = await prisma.promoCode.findUnique({ where: { code: d.code } });
    if (clash) return { ok: false, error: `Code ${d.code} already exists.` };
  }

  const updated = await prisma.promoCode.update({
    where: { id },
    data: {
      code: d.code,
      type: d.type,
      value: d.value,
      startDate: d.startDate ? new Date(d.startDate) : null,
      endDate: d.endDate ? new Date(d.endDate) : null,
      totalLimit: d.totalLimit || null,
      perCustomerLimit: d.perCustomerLimit || null,
      minDays: d.minDays || null,
      minSpend: d.minSpend || null,
      eligibleLocations: serializeStringArray(d.eligibleLocations),
      eligibleCategories: serializeStringArray(d.eligibleCategories),
      active: d.active,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "promo.update",
    entity: "PromoCode",
    entityId: id,
    before,
    after: updated,
  });

  revalidatePath("/admin/discounts");
  revalidatePath(`/admin/discounts/${id}`);
  return { ok: true };
}

export async function togglePromoCodeActive(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const promo = await prisma.promoCode.findUnique({ where: { id } });
  if (!promo) return { ok: false, error: "Not found." };

  await prisma.promoCode.update({
    where: { id },
    data: { active: !promo.active },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: promo.active ? "promo.deactivate" : "promo.activate",
    entity: "PromoCode",
    entityId: id,
  });

  revalidatePath("/admin/discounts");
  return { ok: true };
}

// -- Phase 3d-2b: Delete promo code (only if never redeemed) --

export async function deletePromoCodeAction(
  promoId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin required." };

  const promo = await prisma.promoCode.findUnique({ where: { id: promoId } });
  if (!promo) return { ok: false, error: "Promo not found." };

  const redemptionCount = await prisma.promoRedemption.count({
    where: { promoCodeId: promoId },
  });

  if (redemptionCount > 0) {
    return {
      ok: false,
      error: `Cannot delete - this code has ${redemptionCount} redemption${redemptionCount === 1 ? "" : "s"}. Deactivate it instead.`,
    };
  }

  await prisma.promoCode.delete({ where: { id: promoId } });

  await writeAuditLog({
    userId: auth.user.id,
    action: "promo.delete",
    entity: "PromoCode",
    entityId: promoId,
    before: promo,
  });

  revalidatePath("/admin/discounts");
  return { ok: true };
}

"use server";

import { serializeStringArray } from "@/lib/json-array";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";
import { normalizeCategoryTag, formatCategoryNameAllCaps } from "@/lib/category-tags";

const MAX_CATEGORY_IMAGES = 5;

const categorySchema = z.object({
  name: z.string().min(2).max(80),
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, numbers, and hyphens."),
  vehicleType: z.string().min(2).max(40),
  seats: z.number().int().min(1).max(30),
  transmission: z.enum(["Automatic", "Manual"]),
  fuelType: z.enum(["Petrol", "Hybrid", "Diesel", "Electric"]),
  dailyRateCents: z.number().int().min(100).max(1_000_000),
  oneWayEligible: z.boolean(),
  active: z.boolean(),
  images: z.array(z.string().min(1)).max(MAX_CATEGORY_IMAGES),
  coverImage: z.string().nullable().optional(),
  tag: z.string().optional().default("NONE"),
  description: z.string().max(500).optional().nullable(),
});

function sanitizeMedia(images: string[], coverImage?: string | null) {
  const uniqueImages = Array.from(new Set(images.map((u) => u.trim()).filter(Boolean))).slice(
    0,
    MAX_CATEGORY_IMAGES,
  );
  const resolvedCover =
    coverImage && uniqueImages.includes(coverImage)
      ? coverImage
      : (uniqueImages[0] ?? null);
  return { images: uniqueImages, coverImage: resolvedCover };
}

export async function createCategoryAction(
  raw: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = {
    ...parsed.data,
    name: formatCategoryNameAllCaps(parsed.data.name),
    tag: normalizeCategoryTag(parsed.data.tag),
  };
  const media = sanitizeMedia(d.images, d.coverImage);

  const existing = await prisma.vehicleCategory.findFirst({
    where: { OR: [{ slug: d.slug }, { name: d.name }] },
    select: { id: true },
  });
  if (existing) {
    return { ok: false, error: "A category with that name or slug already exists." };
  }

  const maxSort = await prisma.vehicleCategory.aggregate({ _max: { sortOrder: true } });
  const nextSort = (maxSort._max.sortOrder ?? 0) + 1;

  const created = await prisma.vehicleCategory.create({
    data: {
      name: d.name,
      slug: d.slug,
      vehicleType: d.vehicleType,
      seats: d.seats,
      transmission: d.transmission,
      fuelType: d.fuelType,
      defaultDailyRate: d.dailyRateCents,
      oneWayEligible: d.oneWayEligible,
      active: d.active,
      images: serializeStringArray(media.images),
      coverImage: media.coverImage,
      sortOrder: nextSort,
      tag: d.tag,
      description: d.description || null,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "category.create",
    entity: "VehicleCategory",
    entityId: created.id,
    after: { ...d, images: serializeStringArray(media.images), coverImage: media.coverImage, sortOrder: nextSort },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/");
  revalidatePath("/fleet");
  revalidatePath("/search");
  revalidatePath("/quote");
  return { ok: true };
}

export async function updateCategorySpecsAction(
  categoryId: string,
  raw: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = {
    ...parsed.data,
    name: formatCategoryNameAllCaps(parsed.data.name),
    tag: normalizeCategoryTag(parsed.data.tag),
  };
  const media = sanitizeMedia(d.images, d.coverImage);

  const existing = await prisma.vehicleCategory.findUnique({ where: { id: categoryId } });
  if (!existing) return { ok: false, error: "Category not found." };

  const duplicate = await prisma.vehicleCategory.findFirst({
    where: {
      id: { not: categoryId },
      OR: [{ slug: d.slug }, { name: d.name }],
    },
    select: { id: true },
  });
  if (duplicate) {
    return { ok: false, error: "Another category already uses that name or slug." };
  }

  await prisma.vehicleCategory.update({
    where: { id: categoryId },
    data: {
      name: d.name,
      slug: d.slug,
      vehicleType: d.vehicleType,
      seats: d.seats,
      transmission: d.transmission,
      fuelType: d.fuelType,
      defaultDailyRate: d.dailyRateCents,
      oneWayEligible: d.oneWayEligible,
      active: d.active,
      images: serializeStringArray(media.images),
      coverImage: media.coverImage,
      tag: d.tag,
      description: d.description || null,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "category.update",
    entity: "VehicleCategory",
    entityId: categoryId,
    before: {
      name: existing.name,
      slug: existing.slug,
      vehicleType: existing.vehicleType,
      seats: existing.seats,
      transmission: existing.transmission,
      fuelType: existing.fuelType,
      defaultDailyRate: existing.defaultDailyRate,
      oneWayEligible: existing.oneWayEligible,
      active: existing.active,
      images: existing.images,
      coverImage: existing.coverImage,
    },
    after: { ...d, images: serializeStringArray(media.images), coverImage: media.coverImage },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/");
  revalidatePath("/fleet");
  revalidatePath("/search");
  revalidatePath("/quote");
  return { ok: true };
}

export async function reorderCategoriesAction(
  orderedIds: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return { ok: false, error: "Invalid category ordering." };
  }

  await Promise.all(
    orderedIds.map((id, index) =>
      prisma.vehicleCategory.update({
        where: { id },
        data: { sortOrder: index + 1 },
      }),
    ),
  );

  await writeAuditLog({
    userId: auth.user.id,
    action: "category.reorder",
    entity: "VehicleCategory",
    entityId: "catalog",
    after: { orderedIds },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/");
  revalidatePath("/fleet");
  revalidatePath("/search");
  return { ok: true };
}

export async function deleteCategoryAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Unauthorized" };

  const existing = await prisma.vehicleCategory.findUnique({
    where: { id },
    include: { _count: { select: { vehicles: true, bookings: true } } },
  });
  if (!existing) return { ok: false, error: "Category not found." };

  if (existing._count.vehicles > 0 || existing._count.bookings > 0) {
    return {
      ok: false,
      error: `Cannot delete "${existing.name}" because it has ${existing._count.vehicles} vehicle(s) and ${existing._count.bookings} booking(s) attached. Keep it Inactive instead.`,
    };
  }

  await prisma.vehicleCategory.delete({ where: { id } });

  await writeAuditLog({
    userId: auth.user.id,
    action: "category.delete",
    entity: "VehicleCategory",
    entityId: id,
    before: { name: existing.name, slug: existing.slug },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/fleet");
  revalidatePath("/search");
  revalidatePath("/");
  return { ok: true };
}

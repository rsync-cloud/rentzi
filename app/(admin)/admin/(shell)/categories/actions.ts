"use server";

import { serializeStringArray } from "@/lib/json-array";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";
import {
  normalizeCategoryTag,
  normalizeHexColor,
  normalizeTagKey,
  pickContrastingTextColor,
  formatCategoryNameAllCaps,
} from "@/lib/category-tags";

const MAX_CATEGORY_IMAGES = 5;
const MAX_CATEGORY_TAGS = 6;
const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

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
  tagIds: z.array(z.string().min(1)).max(MAX_CATEGORY_TAGS).optional().default([]),
  locationIds: z.array(z.string().min(1)).min(1, "Select at least one branch location."),
  description: z.string().max(500).optional().nullable(),
  fuelAverage: z.string().trim().max(40).nullable().optional(),
  fiveStarSafety: z.boolean().optional().default(false),
});

const createTagSchema = z.object({
  label: z.string().trim().min(1, "Tag label is required.").max(32, "Tag label must be 32 chars or fewer."),
  bgColor: z.string().regex(HEX_RE, "Background color must be a valid #RRGGBB hex code."),
  textColor: z.string().regex(HEX_RE, "Text color must be a valid #RRGGBB hex code.").optional(),
});

const updateTagSchema = z.object({
  label: z.string().trim().min(1).max(32).optional(),
  bgColor: z.string().regex(HEX_RE).optional(),
  textColor: z.string().regex(HEX_RE).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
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

function revalidateCategorySurfaces() {
  revalidatePath("/admin/categories");
  revalidatePath("/");
  revalidatePath("/fleet");
  revalidatePath("/search");
  revalidatePath("/quote");
}

async function syncCategoryTags(categoryId: string, tagIds: string[]) {
  const uniqueTagIds = Array.from(new Set(tagIds.filter(Boolean))).slice(0, MAX_CATEGORY_TAGS);
  const validTags = uniqueTagIds.length
    ? await prisma.categoryTag.findMany({
        where: { id: { in: uniqueTagIds } },
        orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
        select: { id: true, key: true },
      })
    : [];

  await prisma.vehicleCategoryTag.deleteMany({ where: { categoryId } });

  if (validTags.length > 0) {
    await prisma.vehicleCategoryTag.createMany({
      data: validTags.map((t, index) => ({
        categoryId,
        tagId: t.id,
        sortOrder: index,
      })),
    });
  }

  await prisma.vehicleCategory.update({
    where: { id: categoryId },
    data: { tag: validTags[0]?.key ?? "NONE" },
  });

  return validTags;
}

async function syncCategoryLocations(categoryId: string, locationIds: string[]) {
  const uniqueIds = Array.from(new Set(locationIds.filter(Boolean)));
  const validLocations = uniqueIds.length
    ? await prisma.location.findMany({
        where: { id: { in: uniqueIds }, active: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];

  if (validLocations.length === 0) {
    throw new Error("At least one active branch location is required.");
  }

  await prisma.vehicleCategoryLocation.deleteMany({ where: { categoryId } });
  await prisma.vehicleCategoryLocation.createMany({
    data: validLocations.map((loc) => ({
      categoryId,
      locationId: loc.id,
    })),
  });

  return validLocations;
}

export async function createCategoryTagAction(
  raw: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const parsed = createTagSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }

  const label = parsed.data.label.toUpperCase();
  const key = normalizeTagKey(label);
  if (!key) return { ok: false, error: "Tag label must contain letters or numbers." };

  const existing = await prisma.categoryTag.findUnique({ where: { key }, select: { id: true } });
  if (existing) return { ok: false, error: `A tag named "${label}" already exists.` };

  const bgColor = normalizeHexColor(parsed.data.bgColor, "#0B3048");
  const textColor = parsed.data.textColor
    ? normalizeHexColor(parsed.data.textColor, pickContrastingTextColor(bgColor))
    : pickContrastingTextColor(bgColor);

  const maxSort = await prisma.categoryTag.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.categoryTag.create({
    data: {
      key,
      label,
      bgColor,
      textColor,
      badgeClass: null,
      sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
      active: true,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "category_tag.create",
    entity: "CategoryTag",
    entityId: created.id,
    after: { key, label, bgColor, textColor },
  });

  revalidateCategorySurfaces();
  return { ok: true };
}

export async function updateCategoryTagAction(
  tagId: string,
  raw: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const parsed = updateTagSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }

  const existing = await prisma.categoryTag.findUnique({ where: { id: tagId } });
  if (!existing) return { ok: false, error: "Tag not found." };

  const nextLabel = parsed.data.label ? parsed.data.label.trim().toUpperCase() : existing.label;
  const nextKey = parsed.data.label ? normalizeTagKey(nextLabel) : existing.key;
  if (!nextKey) return { ok: false, error: "Tag label must contain letters or numbers." };

  if (nextKey !== existing.key) {
    const dup = await prisma.categoryTag.findUnique({ where: { key: nextKey }, select: { id: true } });
    if (dup) return { ok: false, error: `A tag named "${nextLabel}" already exists.` };
  }

  const nextBg = parsed.data.bgColor ? normalizeHexColor(parsed.data.bgColor, existing.bgColor) : existing.bgColor;
  const nextText = parsed.data.textColor
    ? normalizeHexColor(parsed.data.textColor, existing.textColor)
    : parsed.data.bgColor
      ? pickContrastingTextColor(nextBg)
      : existing.textColor;

  const nextActive = parsed.data.active ?? existing.active;
  let detachedCategoriesCount = 0;

  if (existing.active && nextActive === false) {
    const affectedLinks = await prisma.vehicleCategoryTag.findMany({
      where: { tagId },
      select: { categoryId: true },
    });
    const uniqueCategoryIds = Array.from(new Set(affectedLinks.map((l) => l.categoryId)));
    detachedCategoriesCount = uniqueCategoryIds.length;

    await prisma.vehicleCategoryTag.deleteMany({ where: { tagId } });

    for (const categoryId of uniqueCategoryIds) {
      const remainingActive = await prisma.vehicleCategoryTag.findFirst({
        where: { categoryId, tag: { active: true } },
        orderBy: { sortOrder: "asc" },
        include: { tag: { select: { key: true } } },
      });
      await prisma.vehicleCategory.update({
        where: { id: categoryId },
        data: { tag: remainingActive?.tag.key ?? "NONE" },
      });
    }
  }

  await prisma.categoryTag.update({
    where: { id: tagId },
    data: {
      key: nextKey,
      label: nextLabel,
      bgColor: nextBg,
      textColor: nextText,
      active: parsed.data.active ?? existing.active,
      sortOrder: parsed.data.sortOrder ?? existing.sortOrder,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "category_tag.update",
    entity: "CategoryTag",
    entityId: tagId,
    before: { key: existing.key, label: existing.label, bgColor: existing.bgColor, textColor: existing.textColor, active: existing.active },
    after: { key: nextKey, label: nextLabel, bgColor: nextBg, textColor: nextText, active: nextActive, detachedCategoriesCount },
  });

  revalidateCategorySurfaces();
  return { ok: true };
}

export async function deleteCategoryTagAction(
  tagId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) return { ok: false, error: "Manager or Super Admin access required." };

  const existing = await prisma.categoryTag.findUnique({
    where: { id: tagId },
    include: { _count: { select: { categories: true } } },
  });
  if (!existing) return { ok: false, error: "Tag not found." };

  const affectedLinks = await prisma.vehicleCategoryTag.findMany({
    where: { tagId },
    select: { categoryId: true },
  });
  await prisma.categoryTag.delete({ where: { id: tagId } });
   for (const link of affectedLinks) {
    const remaining = await prisma.vehicleCategoryTag.findFirst({
      where: { categoryId: link.categoryId },
      orderBy: { sortOrder: "asc" },
      include: { tag: { select: { key: true } } },
    });
    await prisma.vehicleCategory.update({
      where: { id: link.categoryId },
      data: { tag: remaining?.tag.key ?? "NONE" },
    });
  }

  await writeAuditLog({
    userId: auth.user.id,
    action: "category_tag.delete",
    entity: "CategoryTag",
    entityId: tagId,
    before: { key: existing.key, label: existing.label, affectedCategories: existing._count.categories },
  });

  revalidateCategorySurfaces();
  return { ok: true };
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
      fuelAverage: d.fuelAverage && d.fuelAverage.trim() ? d.fuelAverage.trim() : null,
      fiveStarSafety: Boolean(d.fiveStarSafety),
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

  const assignedTags = await syncCategoryTags(created.id, d.tagIds);
  const assignedLocations = await syncCategoryLocations(created.id, d.locationIds);

  await writeAuditLog({
    userId: auth.user.id,
    action: "category.create",
    entity: "VehicleCategory",
    entityId: created.id,
    after: {
      ...d,
      tagIds: assignedTags.map((t) => t.id),
      locationIds: assignedLocations.map((l) => l.id),
      images: serializeStringArray(media.images),
      coverImage: media.coverImage,
      sortOrder: nextSort,
    },
  });

  revalidateCategorySurfaces();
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
      fuelAverage: d.fuelAverage && d.fuelAverage.trim() ? d.fuelAverage.trim() : null,
      fiveStarSafety: Boolean(d.fiveStarSafety),
      defaultDailyRate: d.dailyRateCents,
      oneWayEligible: d.oneWayEligible,
      active: d.active,
      images: serializeStringArray(media.images),
      coverImage: media.coverImage,
      tag: d.tag,
      description: d.description || null,
    },
  });

  const assignedTags = await syncCategoryTags(categoryId, d.tagIds);
  const assignedLocations = await syncCategoryLocations(categoryId, d.locationIds);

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
    after: {
      ...d,
      tagIds: assignedTags.map((t) => t.id),
      locationIds: assignedLocations.map((l) => l.id),
      images: serializeStringArray(media.images),
      coverImage: media.coverImage,
    },
  });

  revalidateCategorySurfaces();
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

  revalidateCategorySurfaces();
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

  revalidateCategorySurfaces();
  return { ok: true };
}

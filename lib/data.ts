import type { CategoryTagDTO } from "@/lib/category-tags";
import { parseStringArray } from "@/lib/json-array";
import { prisma } from "@/lib/prisma";

export async function getCategories() {
  return prisma.vehicleCategory.findMany({
    where: { active: true },
    include: { vehicles: { where: { archived: false }, include: { location: true } }, categoryTags: {
        where: { tag: { active: true } },
        orderBy: { sortOrder: "asc" },
        include: { tag: true },
      } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function getCatalogCategories() {
  const categories = await prisma.vehicleCategory.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      vehicles: {
        where: { archived: false, status: "Available" },
        select: {
          photos: true,
          location: { select: { name: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      categoryTags: {
        where: { tag: { active: true } },
        orderBy: { sortOrder: "asc" },
        include: { tag: true },
      },
      categoryLocations: {
        where: { location: { active: true } },
        include: { location: { select: { id: true, name: true } } },
      },
    },
  });

  return categories.map((cat) => {
    const categoryImages = Array.from(
      new Set(
        [cat.coverImage, ...parseStringArray(cat.images)].filter(
          (u): u is string => Boolean(u),
        ),
      ),
    );
    const vehicleFallbackImages = Array.from(
      new Set(
        cat.vehicles
          .flatMap((v) => parseStringArray(v.photos))
          .filter((u): u is string => Boolean(u)),
      ),
    );
    const mergedImages =
      categoryImages.length > 0 ? categoryImages : vehicleFallbackImages;
    const samplePhoto = mergedImages[0] ?? null;
    const branchNames = Array.from(
      new Set(cat.categoryLocations.map((cl) => cl.location.name)),
    ).sort();

    return {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      vehicleType: cat.vehicleType,
      seats: cat.seats,
      transmission: cat.transmission,
      fuelType: cat.fuelType,
      fuelAverage: cat.fuelAverage ?? null,
      fiveStarSafety: Boolean(cat.fiveStarSafety),
      defaultDailyRate: cat.defaultDailyRate,
      oneWayEligible: cat.oneWayEligible,
      sortOrder: cat.sortOrder,
      samplePhoto,
      tag: cat.tag ?? "NONE",
      tags: (cat.categoryTags ?? []).map((ct: { tag: CategoryTagDTO }) => ({
        id: ct.tag.id,
        key: ct.tag.key,
        label: ct.tag.label,
        bgColor: ct.tag.bgColor,
        textColor: ct.tag.textColor,
        badgeClass: ct.tag.badgeClass,
        sortOrder: ct.tag.sortOrder,
        active: ct.tag.active,
      })) as CategoryTagDTO[],
        images: mergedImages,
        branchNames,
      fleetCount: cat.vehicles.length,
    };
  });
}

export async function getVehicles() {
  return prisma.vehicle.findMany({
    where: { archived: false, status: "Available" },
    include: { category: true, location: true },
    orderBy: { category: { defaultDailyRate: "asc" } },
  });
}

export async function getFeaturedVehicles(limit = 6) {
  return prisma.vehicle.findMany({
    where: { archived: false, status: "Available" },
    include: { category: true, location: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getVehicleBySlug(categorySlug: string, slug: string) {
  return prisma.vehicle.findFirst({
    where: { slug, archived: false, category: { slug: categorySlug } },
    include: { category: true, location: true },
  });
}

export async function getSimilarVehicles(categoryId: string, excludeId: string, take = 3) {
  return prisma.vehicle.findMany({
    where: { archived: false, status: "Available", categoryId, id: { not: excludeId } },
    include: { category: true, location: true },
    take,
  });
}

export async function getLocations() {
  return prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } });
}

export async function getInsuranceTiers() {
  return prisma.insuranceTier.findMany({ where: { active: true }, orderBy: { pricePerDay: "asc" } });
}

export async function getExtras() {
  return prisma.extra.findMany({ where: { active: true }, orderBy: { name: "asc" } });
}

export async function getApprovedReviews(take = 20) {
  return prisma.review.findMany({
    where: { status: "Approved" },
    include: {
      customer: { select: { firstName: true, lastName: true } },
      vehicle: {
        select: {
          make: true,
          model: true,
          slug: true,
          category: { select: { slug: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function getVehicleApprovedReviews(vehicleId: string, take = 10) {
  return prisma.review.findMany({
    where: { status: "Approved", vehicleId },
    include: { customer: { select: { firstName: true, lastName: true } } },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export type HeroSpotlightItem = {
  badge: "Latest arrival" | "Highest rated";
  vehicle: Awaited<ReturnType<typeof getFeaturedVehicles>>[number];
  avgRating?: number;
  reviewCount?: number;
};

export async function getHeroSpotlightVehicles(): Promise<HeroSpotlightItem[]> {
  const available = await prisma.vehicle.findMany({
    where: { archived: false, status: "Available" },
    include: {
      category: true,
      location: true,
      reviews: {
        where: { status: "Approved" },
        select: { rating: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (available.length === 0) return [];

  const latest = available[0];
  const items: HeroSpotlightItem[] = [
    {
      badge: "Latest arrival",
      vehicle: latest,
      avgRating:
        latest.reviews.length > 0
          ? latest.reviews.reduce((s, r) => s + r.rating, 0) / latest.reviews.length
          : undefined,
      reviewCount: latest.reviews.length,
    },
  ];

  const pool = available.length > 1 ? available.filter((v) => v.id !== latest.id) : available;
  const ratedPool = pool
    .filter((v) => v.reviews.length > 0)
    .map((v) => ({
      vehicle: v,
      avg: v.reviews.reduce((s, r) => s + r.rating, 0) / v.reviews.length,
      count: v.reviews.length,
    }));

  if (ratedPool.length > 0) {
    const maxAvg = Math.max(...ratedPool.map((r) => r.avg));
    const tied = ratedPool.filter((r) => Math.abs(r.avg - maxAvg) < 0.001);
    const chosen = tied[Math.floor(Math.random() * tied.length)];
    if (chosen && chosen.vehicle.id !== latest.id) {
      items.push({
        badge: "Highest rated",
        vehicle: chosen.vehicle,
        avgRating: chosen.avg,
        reviewCount: chosen.count,
      });
    }
  } else if (pool.length > 0 && pool[0].id !== latest.id) {
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    items.push({
      badge: "Highest rated",
      vehicle: chosen,
    });
  }

  return items;
}

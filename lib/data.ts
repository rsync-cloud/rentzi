import { prisma } from "@/lib/prisma";
import { vehicleSlugOf } from "@/lib/format";

export async function getCategories() {
  return prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } });
}

export async function getVehicles() {
  return prisma.vehicle.findMany({
    where: { archived: false, status: "Available" },
    include: { category: true, location: true },
    orderBy: { dailyRate: "asc" },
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

export async function getVehicleBySlug(categorySlug: string, vehicleSlug: string) {
  const candidates = await prisma.vehicle.findMany({
    where: { archived: false, category: { slug: categorySlug } },
    include: { category: true, location: true },
  });
  return candidates.find((v) => vehicleSlugOf(v) === vehicleSlug) ?? null;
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

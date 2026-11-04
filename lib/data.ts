import { prisma } from "@/lib/prisma";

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

import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://ferndrive.co.nz";
  const now = new Date();

  const [vehicles, categories] = await Promise.all([
    prisma.vehicle.findMany({
      where: { archived: false },
      select: { slug: true, category: { select: { slug: true } }, updatedAt: true },
    }),
    prisma.vehicleCategory.findMany({
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${baseUrl}/fleet`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/locations`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/locations/auckland`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/locations/hamilton`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/insurance`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/inquire`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/quote`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/cancellation-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const categoryPages: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${baseUrl}/fleet/${c.slug}`,
    lastModified: c.updatedAt,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const vehiclePages: MetadataRoute.Sitemap = vehicles
    .filter((v) => v.slug)
    .map((v) => ({
      url: `${baseUrl}/fleet/${v.category.slug}/${v.slug}`,
      lastModified: v.updatedAt,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

  return [...staticPages, ...categoryPages, ...vehiclePages];
};

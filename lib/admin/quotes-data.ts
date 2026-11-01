import { prisma } from "@/lib/prisma";

export type QuoteExpiryFilter = "all" | "valid" | "expired";

export type QuotesFilter = {
  search?: string;
  expiry?: QuoteExpiryFilter;
  from?: string;
  to?: string;
};

export async function getQuotesForAdmin(filter: QuotesFilter = {}) {
  const now = new Date();
  const where: any = {};

  if (filter.search) {
    const s = filter.search.trim();
    where.OR = [
      { reference: { contains: s, mode: "insensitive" } },
      { fullName: { contains: s, mode: "insensitive" } },
      { email: { contains: s, mode: "insensitive" } },
      { phone: { contains: s } },
    ];
  }

  if (filter.from || filter.to) {
    where.createdAt = {};
    if (filter.from) where.createdAt.gte = new Date(filter.from + "T00:00:00");
    if (filter.to) where.createdAt.lte = new Date(filter.to + "T23:59:59");
  }

  if (filter.expiry === "valid") {
    where.expiresAt = { gt: now };
  } else if (filter.expiry === "expired") {
    where.expiresAt = { lte: now };
  }

  const [quotes, total, validCount, expiredCount, convertedCount] = await Promise.all([
    prisma.quote.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        reference: true,
        accessToken: true,
        fullName: true,
        email: true,
        phone: true,
        categorySlug: true,
        days: true,
        totalAmount: true,
        expiresAt: true,
        createdAt: true,
        status: true,
      },
    }),
    prisma.quote.count({ where: {} }),
    prisma.quote.count({ where: { expiresAt: { gt: now }, status: { not: "Converted" } } }),
    prisma.quote.count({ where: { expiresAt: { lte: now }, status: { not: "Converted" } } }),
    prisma.quote.count({ where: { status: "Converted" } }),
  ]);

  return { quotes, total, validCount, expiredCount, convertedCount };
}

export function quoteExpiryLabel(
  expiresAt: Date,
  status: string,
  now: Date = new Date(),
): { label: string; tone: "success" | "warning" | "error" | "info" } {
  if (status === "Converted") {
    return { label: "Converted", tone: "info" };
  }

  const ms = expiresAt.getTime() - now.getTime();
  const days = Math.floor(ms / 86_400_000);

  if (ms < 0) {
    const daysAgo = Math.abs(days);
    return {
      label: daysAgo === 0 ? "Expired today" : `Expired ${daysAgo}d ago`,
      tone: "error",
    };
  }

  if (days < 2) {
    const hours = Math.max(1, Math.floor(ms / 3_600_000));
    return { label: `Expires in ${hours}h`, tone: "warning" };
  }

  return { label: `Expires in ${days}d`, tone: "success" };
}

// Pretty-print a category slug: "compact-suv" -> "Compact SUV"
export function prettyCategory(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

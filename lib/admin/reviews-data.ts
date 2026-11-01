import { prisma } from "@/lib/prisma";

export type ReviewStatus = "Pending" | "Approved" | "Rejected";

export async function getReviewsForModeration(status?: ReviewStatus) {
  const [reviews, counts] = await Promise.all([
    prisma.review.findMany({
      where: status ? { status } : {},
      include: {
        customer: { select: { firstName: true, lastName: true } },
        vehicle: { select: { make: true, model: true, rego: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.review.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const countMap = new Map(counts.map((c) => [c.status, c._count._all]));
  return {
    reviews,
    counts: {
      all: counts.reduce((s, c) => s + c._count._all, 0),
      pending: countMap.get("Pending") ?? 0,
      approved: countMap.get("Approved") ?? 0,
      rejected: countMap.get("Rejected") ?? 0,
    },
  };
}

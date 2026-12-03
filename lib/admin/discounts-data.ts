import { prisma } from "@/lib/prisma";

export async function getPromoCodes() {
  return prisma.promoCode.findMany({
    include: {
      redemptions: {
        include: {
          booking: {
            select: {
              id: true,
              reference: true,
              status: true,
              customer: {
                select: {
                  firstName: true,
                  lastName: true,
                  user: { select: { email: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export function isPromoExpired(
  promo: { endDate: Date | string | null | undefined },
  now: Date = new Date(),
): boolean {
  if (!promo.endDate) return false;
  const end = promo.endDate instanceof Date ? promo.endDate : new Date(promo.endDate);
  if (Number.isNaN(end.getTime())) return false;
  return end.getTime() < now.getTime();
}

export function promoStats(promo: {
  redemptions: { discountAmount: number }[];
  totalLimit: number | null;
}) {
  const used = promo.redemptions.length;
  const totalDiscount = promo.redemptions.reduce((s, r) => s + r.discountAmount, 0);
  const remaining = promo.totalLimit ? Math.max(0, promo.totalLimit - used) : null;
  return { used, totalDiscount, remaining };
}

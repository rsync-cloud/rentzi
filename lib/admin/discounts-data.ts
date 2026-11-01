import { prisma } from "@/lib/prisma";

export async function getPromoCodes() {
  return prisma.promoCode.findMany({
    include: {
      redemptions: {
        select: { discountAmount: true, createdAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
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

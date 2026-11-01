import { prisma } from "@/lib/prisma";
import type { Booking } from "@prisma/client";

/**
 * Idempotently ensure a PromoRedemption row exists for this booking.
 * Safe to call multiple times (upsert by bookingId which is @unique).
 * No-ops if:
 *  - No promo code was applied to the booking
 *  - The winning discount was not the Promo (Length/EarlyBird beat it)
 *  - Discount amount is 0 or negative
 *  - Guest booking (no customerId - schema requires it)
 */
export async function ensurePromoRedemption(
  booking: Pick<
    Booking,
    "id" | "promoCode" | "customerId" | "appliedDiscountKind" | "appliedDiscountAmount"
  >,
): Promise<void> {
  if (!booking.promoCode) return;
  if (!booking.customerId) return;
  if (booking.appliedDiscountKind !== "Promo") return;
  if (booking.appliedDiscountAmount <= 0) return;

  const promo = await prisma.promoCode.findUnique({
    where: { code: booking.promoCode },
    select: { id: true },
  });
  if (!promo) return;

  await prisma.promoRedemption.upsert({
    where: { bookingId: booking.id },
    update: {},
    create: {
      promoCodeId: promo.id,
      bookingId: booking.id,
      customerId: booking.customerId,
      discountAmount: booking.appliedDiscountAmount,
    },
  });
}

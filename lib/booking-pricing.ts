import { prisma } from "@/lib/prisma";
import { computePricing, type PricingResult } from "@/lib/pricing";

export async function getBookingPricingForDisplay(
  bookingId: string,
): Promise<PricingResult | null> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: { include: { category: true } },
      category: true,
      pickupLocation: true,
      returnLocation: true,
      items: true,
    },
  });
  if (!booking) return null;

  const category = booking.category ?? booking.vehicle?.category ?? null;
  const dailyRate = category?.defaultDailyRate ?? 0;
  const oneWayEligible =
    category?.oneWayEligible ?? booking.vehicle?.oneWayEligible ?? true;

  return computePricing({
    vehicle: {
      dailyRate,
      oneWayEligible,
      categorySlug: category?.slug,
    },
    pickupDate: booking.pickupDate,
    returnDate: booking.returnDate,
    pickupLocationId: booking.pickupLocationId,
    returnLocationId: booking.returnLocationId,
    pickupLocationName: booking.pickupLocation.name,
    returnLocationName: booking.returnLocation.name,
    insuranceTierId: booking.insuranceTierId,
    extras: booking.items.map((i) => ({ extraId: i.extraId, quantity: i.quantity })),
    promoCode: booking.promoCode,
    customerId: booking.customerId,
    hasSecondDriver: booking.hasSecondDriver,
    additionalDriverCount: (() => {
      const raw = booking.driver2Json as Record<string, unknown> | null;
      if (raw && Array.isArray(raw._extraDrivers)) {
        return Math.max(booking.hasSecondDriver ? 1 : 0, raw._extraDrivers.length);
      }
      return booking.hasSecondDriver ? 1 : 0;
    })(),
    now: new Date(),
  });
}

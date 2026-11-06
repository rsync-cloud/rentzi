import { prisma } from "@/lib/prisma";
import { computePricing, type PricingResult } from "@/lib/pricing";

export async function getBookingPricingForDisplay(
  bookingId: string,
): Promise<PricingResult | null> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      items: true,
    },
  });
  if (!booking || !booking.vehicle) return null;

  return computePricing({
    vehicle: {
      dailyRate: booking.vehicle.dailyRate,
      oneWayEligible: booking.vehicle.oneWayEligible,
      categorySlug: booking.vehicle.category.slug,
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
    now: new Date(),
  });
}

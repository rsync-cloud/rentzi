import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { requireBookingAccess } from "@/lib/booking-access";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { InsuranceForm } from "@/components/booking/insurance-form";
import { computeDays } from "@/lib/pricing";

export default async function BookingStep3({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  const [booking, tiers] = await Promise.all([
    prisma.booking.findUnique({
      where: { id },
      include: { vehicle: { include: { category: true } }, pickupLocation: true, returnLocation: true },
    }),
    prisma.insuranceTier.findMany({ where: { active: true }, orderBy: { pricePerDay: "asc" } }),
  ]);
  if (!booking || !booking.vehicle) notFound();

  const tier = booking.insuranceTierId
    ? tiers.find((t) => t.id === booking.insuranceTierId) ?? null
    : null;

  const _pricing = await getBookingPricingForDisplay(id);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={3} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">
            <Link href={`/booking/${booking.id}/extras`} className="text-stone hover:text-ink">← Extras</Link>
            <span className="ml-3">STEP 3 OF 7</span>
          </p>
          <h1 className="mt-2 text-3xl text-ink">Choose your cover</h1>
          <p className="mt-3 max-w-xl text-stone">Exactly one tier per booking. Limited is the default.</p>
          <div className="mt-8">
            <InsuranceForm bookingId={booking.id} tiers={tiers} initial={booking.insuranceTierId} days={computeDays(booking.pickupDate, booking.returnDate)} />
          </div>
        </div>
        <SummarySidebar
          booking={booking}
          vehicle={booking.vehicle}
          pickupLocation={booking.pickupLocation}
          returnLocation={booking.returnLocation}
          insuranceTier={tier}
          breakdown={_pricing?.breakdown}
        />
      </div>
    </div>
  );
}

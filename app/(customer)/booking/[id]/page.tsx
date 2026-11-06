import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { requireBookingAccess } from "@/lib/booking-access";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";

export default async function BookingStep1({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
    },
  });
  if (!booking || !booking.vehicle) notFound();

  const tier = booking.insuranceTierId
    ? await prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId } })
    : null;

  const _pricing = await getBookingPricingForDisplay(id);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={1} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">STEP 1 OF 7</p>
          <h1 className="mt-2 text-3xl text-ink">Review your selection</h1>
          <p className="mt-3 max-w-xl text-stone">
            Check the dates and vehicle below. If everything looks right, continue to add extras.
          </p>

          <dl className="mt-8 grid gap-3 rounded-sm border border-fog bg-white p-6 text-sm sm:grid-cols-2">
            <div><dt className="text-stone">Vehicle</dt><dd className="text-ink">{booking.vehicle.make} {booking.vehicle.model}</dd></div>
            <div><dt className="text-stone">Category</dt><dd className="text-ink">{booking.vehicle.category.name}</dd></div>
            <div><dt className="text-stone">Pickup</dt><dd className="text-ink">{fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}</dd></div>
            <div><dt className="text-stone">Return</dt><dd className="text-ink">{fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}</dd></div>
            <div><dt className="text-stone">Pickup location</dt><dd className="text-ink">{booking.pickupLocation.name}</dd></div>
            <div><dt className="text-stone">Return location</dt><dd className="text-ink">{booking.returnLocation.name}</dd></div>
          </dl>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/booking/${booking.id}/extras`} className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
              Continue to extras
            </Link>
            <Link
              href={`/fleet/${booking.vehicle.category.slug}/${booking.vehicle.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
            >
              View car details
            </Link>
            <Link href="/" className="rounded-sm border border-fog px-5 py-2.5 text-sm font-medium text-stone hover:border-stone hover:text-ink">
              Start over
            </Link>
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

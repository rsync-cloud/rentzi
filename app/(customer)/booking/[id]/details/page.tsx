import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { requireBookingAccess } from "@/lib/booking-access";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { DriverForm } from "@/components/booking/driver-form";
import { isSmsAvailable } from "@/lib/sms";

export default async function BookingStep4({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { vehicle: { include: { category: true } }, pickupLocation: true, returnLocation: true },
  });
  if (!booking || !booking.vehicle) notFound();

  const tier = booking.insuranceTierId
    ? await prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId } })
    : null;

  const _pricing = await getBookingPricingForDisplay(id);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={4} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">
            <Link href={`/booking/${booking.id}/insurance`} className="text-stone hover:text-ink">{"<-"} Cover</Link>
            <span className="ml-3">STEP 4 OF 7</span>
          </p>
          <h1 className="mt-2 text-3xl text-ink">Driver details</h1>
          <p className="mt-3 max-w-xl text-stone">Must be the licence of the person picking up the vehicle.</p>
          <div className="mt-8">
            <DriverForm
              bookingId={booking.id}
              smsAvailable={isSmsAvailable()}
              initial={{
                driver: (booking.driverJson ?? {}) as Record<string, string>,
                driver2: (booking.driver2Json ?? null) as Record<string, string> | null,
                smsOptIn: booking.smsOptIn,
              }}
            />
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

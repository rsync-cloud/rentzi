import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { ReviewForm } from "@/components/booking/review-form";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";

export default async function BookingStep5({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  // Already paid? Go to confirmation
  if (access.status === "Confirmed") {
    redirect(`/booking/${id}/confirmation`);
  }
  if (access.status === "Cancelled") {
    redirect(`/booking/${id}/cancel`);
  }

  // Driver details required before review
  if (!access.customerId) {
    redirect(`/booking/${id}/details`);
  }

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      items: true,
    },
  });
  if (!booking || !booking.vehicle) notFound();

  const tier = booking.insuranceTierId
    ? await prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId } })
    : null;

  const pricing = await getBookingPricingForDisplay(id);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={5} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">
            <Link href={`/booking/${booking.id}/details`} className="text-stone hover:text-ink">← Driver details</Link>
            <span className="ml-3">STEP 5 OF 7</span>
          </p>
          <h1 className="mt-2 text-3xl text-ink">Review and accept</h1>
          <p className="mt-3 max-w-xl text-stone">
            Review the price breakdown and accept our terms. Payment happens on the next step.
          </p>
          <div className="mt-8">
            <ReviewForm
              bookingId={id}
              total={booking.totalAmount}
              breakdown={pricing?.breakdown ?? []}
              initialNotes={booking.customerNotes ?? ""}
            />
          </div>
        </div>
        <SummarySidebar
          booking={booking}
          vehicle={booking.vehicle}
          pickupLocation={booking.pickupLocation}
          returnLocation={booking.returnLocation}
          insuranceTier={tier}
          breakdown={pricing?.breakdown}
        />
      </div>
    </div>
  );
}

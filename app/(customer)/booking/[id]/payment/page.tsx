import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { StripePaymentForm } from "@/components/booking/stripe-payment-form";
import { createOrRetrievePaymentIntent } from "@/app/(customer)/booking/actions";

export default async function BookingStep6({ params }: { params: Promise<{ id: string }> }) {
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

  // Driver details required
  if (!access.customerId) {
    redirect(`/booking/${id}/details`);
  }

  // Terms must be accepted BEFORE we let them pay
  if (!access.acceptedTermsAt || !access.acceptedCancellationAt) {
    redirect(`/booking/${id}/review`);
  }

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

  const pi = await createOrRetrievePaymentIntent(id);
  if (!pi.ok) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6">
        <p className="rounded-sm border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
          {pi.error}
        </p>
        <p className="mt-4 text-sm text-stone">
          <Link href="/" className="text-rust hover:underline">← Start a new search</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={6} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">
            <Link href={`/booking/${booking.id}/review`} className="text-stone hover:text-ink">← Back to review</Link>
            <span className="ml-3">STEP 6 OF 7</span>
          </p>
          <h1 className="mt-2 text-3xl text-ink">Payment</h1>
          <p className="mt-3 max-w-xl text-stone">
            Card or Afterpay. Your card is charged when you click Pay below.
          </p>
          <div className="mt-8 rounded-sm border border-fog bg-white p-6">
            <StripePaymentForm clientSecret={pi.clientSecret} bookingId={id} />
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

export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { ReviewForm } from "@/components/booking/review-form";
import { StripePaymentForm } from "@/components/booking/stripe-payment-form";
import { createOrRetrievePaymentIntent } from "@/app/(customer)/booking/actions";
import { getCancellationPolicy, getReservationSettings } from "@/lib/settings";
import { formatNZD } from "@/lib/format";
import { isPaymentMode, type PaymentMode } from "@/lib/booking-types";

export default async function BookingStep3({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { id } = await params;

  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");
  if (access.status === "Confirmed") {
    redirect(`/booking/${id}/confirmation`);
  }
  if (access.status === "Cancelled") redirect(`/booking/${id}/cancel`);
  if (!access.customerId) redirect(`/booking/${id}/details`);

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { category: true } },
      category: true,
      pickupLocation: true,
      returnLocation: true,
      items: true,
    },
  });
  if (!booking) notFound();

  const categories = await prisma.vehicleCategory.findMany({
    where: { active: true },
    orderBy: { defaultDailyRate: "asc" },
    select: { id: true, name: true, defaultDailyRate: true },
  });

  const tier = booking.insuranceTierId
    ? await prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId } })
    : null;

  const [_pricing, policy, reservationSettings] = await Promise.all([
    getBookingPricingForDisplay(id),
    getCancellationPolicy(),
    getReservationSettings(),
  ]);

  const termsAccepted = !!(access.acceptedTermsAt && access.acceptedCancellationAt);
  const depositAvailable =
    reservationSettings.depositPercent > 0 && reservationSettings.depositPercent < 100;
  const depositAmount = depositAvailable
    ? Math.round((booking.totalAmount * reservationSettings.depositPercent) / 100)
    : 0;

  const sp = await searchParams;
  const mode: PaymentMode | null = isPaymentMode(sp?.mode) ? sp.mode : null;

  if (!mode || !termsAccepted) {
    return (
      <div className="mx-auto max-w-[1520px] px-4 py-10 md:px-6 md:py-14">
        <ProgressBar current={3} />
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
            <p className="eyebrow flex items-center gap-3">
              <Link
                href={`/booking/${booking.id}/details`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0B3048]/20 bg-[#0B3048]/8 px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-[#0B3048] transition-all hover:border-[#0B3048] hover:bg-[#0B3048] hover:text-[#F2F0EA] dark:border-[#B9F12F]/40 dark:bg-[#071E2E] dark:text-[#B9F12F] dark:hover:border-[#B9F12F] dark:hover:bg-[#B9F12F] dark:hover:text-[#071E2E]"
              >
                &larr; Driver details
              </Link>
              <span>STEP 3 OF 3</span>
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
              Review &amp; confirm
            </h1>
            <div className="mt-6">
              <ReviewForm
                bookingId={id}
                total={booking.totalAmount}
                breakdown={_pricing?.breakdown ?? []}
                depositPercent={reservationSettings.depositPercent}
                initialNotes={booking.customerNotes ?? ""}
                cancellationTiers={policy.tiers}
                alreadyAccepted={termsAccepted}
              />
            </div>
          </div>

          <SummarySidebar
            booking={booking}
            vehicle={booking.vehicle}
            category={booking.category}
            pickupLocation={booking.pickupLocation}
            returnLocation={booking.returnLocation}
            insuranceTier={tier}
            breakdown={_pricing?.breakdown}
          />
        </div>
      </div>
    );
  }

  const pi = await createOrRetrievePaymentIntent(id, mode);
  if (!pi.ok) {
    return (
      <div className="mx-auto max-w-[1520px] px-4 py-16 md:px-6">
        <p className="rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-sm font-medium text-error">
          {pi.error}
        </p>
        <p className="mt-4 text-sm text-stone">
          <Link href={`/booking/${id}/payment`} className="font-semibold text-rust hover:underline">
            &larr; Choose a different payment option
          </Link>
          {" or "}
          <Link href="/" className="font-semibold text-rust hover:underline">
            start a new search
          </Link>
        </p>
      </div>
    );
  }

  const amountDue = mode === "deposit" ? depositAmount : booking.totalAmount;
  const balanceLater = mode === "deposit" ? booking.totalAmount - depositAmount : 0;

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-10 md:px-6 md:py-14">
      <ProgressBar current={3} />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
            <p className="eyebrow flex items-center gap-3">
              <Link
                href={`/booking/${booking.id}/payment`}
                className="text-stone hover:text-ink"
              >
                &larr; Change payment option
              </Link>
              <span>STEP 3 OF 3</span>
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-ink">
              {mode === "deposit" ? "Pay deposit" : "Payment"}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-stone">
              {mode === "deposit"
                ? `Pay ${formatNZD(amountDue)} now to confirm. The remaining ${formatNZD(balanceLater)} is collected at pickup.`
                : "Card or Afterpay. Your payment is processed securely when you click Pay below."}
            </p>

            {mode === "deposit" && (
              <div className="mt-5 rounded-xl border border-bush/40 bg-bush/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-bush">
                  DEPOSIT BOOKING
                </p>
                <p className="mt-1 text-sm text-ink">
                  Balance due at pickup:{" "}
                  <span className="price-mono font-semibold">
                    {formatNZD(balanceLater)}
                  </span>
                </p>
              </div>
            )}

            <div className="mt-6">
              <StripePaymentForm
                clientSecret={pi.clientSecret}
                publishableKey={pi.publishableKey}
                bookingId={id}
                buttonLabel={
                  mode === "deposit"
                    ? `Pay ${formatNZD(amountDue)} deposit`
                    : `Pay ${formatNZD(amountDue)}`
                }
              />
            </div>
          </div>
        </div>

        <SummarySidebar
          booking={booking}
          vehicle={booking.vehicle}
          category={booking.category}
          pickupLocation={booking.pickupLocation}
          returnLocation={booking.returnLocation}
          insuranceTier={tier}
          breakdown={_pricing?.breakdown}
          categories={categories}
          allowModify
        />
      </div>
    </div>
  );
}

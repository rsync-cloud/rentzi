import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { ReviewForm } from "@/components/booking/review-form";
import { PromoCodeForm } from "@/components/booking/promo-code-form";
import { StripePaymentForm } from "@/components/booking/stripe-payment-form";
import { ReserveButton } from "@/components/booking/reserve-button";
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
  if (access.status === "Confirmed") redirect(`/booking/${id}/confirmation`);
  if (access.status === "Cancelled") redirect(`/booking/${id}/cancel`);
  if (!access.customerId) redirect(`/booking/${id}/details`);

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

  const _pricing = await getBookingPricingForDisplay(id);

  const termsAccepted = !!(access.acceptedTermsAt && access.acceptedCancellationAt);

  if (!termsAccepted) {
    const policy = await getCancellationPolicy();
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
        <ProgressBar current={3} />
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
              <p className="eyebrow flex items-center gap-3">
                <Link
                  href={`/booking/${booking.id}/details`}
                  className="text-stone hover:text-ink"
                >
                  &larr; Driver details
                </Link>
                <span>STEP 3 OF 3</span>
              </p>
              <div className="mt-4">
                <PromoCodeForm bookingId={booking.id} appliedCode={booking.promoCode} />
              </div>
            </div>

            <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
              <ReviewForm
                bookingId={id}
                total={booking.totalAmount}
                breakdown={_pricing?.breakdown ?? []}
                initialNotes={booking.customerNotes ?? ""}
                cancellationTiers={policy.tiers}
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

  const reservationSettings = await getReservationSettings();
  const depositAvailable =
    reservationSettings.depositPercent > 0 && reservationSettings.depositPercent < 100;
  const depositAmount = depositAvailable
    ? Math.round((booking.totalAmount * reservationSettings.depositPercent) / 100)
    : 0;

  const sp = await searchParams;
  const mode: PaymentMode | null = isPaymentMode(sp?.mode) ? sp.mode : null;

  if (!mode) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
        <ProgressBar current={3} />
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div>
            <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
              <p className="eyebrow flex items-center gap-3">
                <Link
                  href={`/booking/${booking.id}/details`}
                  className="text-stone hover:text-ink"
                >
                  &larr; Back to details
                </Link>
                <span>STEP 3 OF 3</span>
              </p>
              <h1 className="mt-2 text-3xl font-semibold text-ink">
                How would you like to pay?
              </h1>
              <p className="mt-2 max-w-xl text-sm text-stone">
                Choose how you want to lock in this booking.
              </p>

              <div className="mt-6 space-y-3">
                <Link
                  href={`/booking/${booking.id}/payment?mode=full`}
                  className="block rounded-2xl border border-fog bg-bone/50 p-5 transition-all hover:border-rust hover:bg-white hover:shadow-xs"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-base font-semibold text-ink">Pay full now</p>
                      <p className="mt-1 text-xs text-stone">
                        Card or Afterpay charged today. Instant confirmation.
                      </p>
                    </div>
                    <p className="price-mono text-xl font-semibold text-ink">
                      {formatNZD(booking.totalAmount)}
                    </p>
                  </div>
                </Link>

                {depositAvailable && (
                  <Link
                    href={`/booking/${booking.id}/payment?mode=deposit`}
                    className="block rounded-2xl border border-fog bg-bone/50 p-5 transition-all hover:border-rust hover:bg-white hover:shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-base font-semibold text-ink">
                          Pay {reservationSettings.depositPercent}% deposit now
                        </p>
                        <p className="mt-1 text-xs text-stone">
                          Balance of {formatNZD(booking.totalAmount - depositAmount)}{" "}
                          collected at pickup.
                        </p>
                      </div>
                      <p className="price-mono text-xl font-semibold text-ink">
                        {formatNZD(depositAmount)}
                      </p>
                    </div>
                  </Link>
                )}

                <div className="rounded-2xl border border-fog bg-bone/50 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <p className="text-base font-semibold text-ink">
                        Reserve - pay later
                      </p>
                      <p className="mt-1 text-xs text-stone">
                        We will hold this vehicle and contact you within 24 hours to
                        confirm and arrange payment.
                      </p>
                    </div>
                  </div>
                  <div className="mt-3.5">
                    <ReserveButton bookingId={booking.id} />
                  </div>
                </div>
              </div>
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

  const pi = await createOrRetrievePaymentIntent(id, mode);
  if (!pi.ok) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6">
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
    <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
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
          pickupLocation={booking.pickupLocation}
          returnLocation={booking.returnLocation}
          insuranceTier={tier}
          breakdown={_pricing?.breakdown}
        />
      </div>
    </div>
  );
}

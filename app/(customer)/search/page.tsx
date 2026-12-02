import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { findAvailableVehicles } from "@/lib/availability";
import { computePricing, computeDays } from "@/lib/pricing";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";
import { getMaxBookingWindowDays, getSearchTimeRange } from "@/lib/settings";
import { SearchWidget } from "@/components/customer/search-widget";
import { DiscountBanner } from "@/components/customer/discount-banner";
import { getActiveOffers } from "@/lib/discounts";
import { SearchRevalidator } from "@/components/customer/search-revalidator";
import { BookingStartLink } from "@/components/customer/booking-start-link";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Search" };

type SP = {
  pickupLocation?: string;
  returnLocation?: string;
  pickupDate?: string;
  pickupTime?: string;
  returnDate?: string;
  returnTime?: string;
  error?: string;
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;

  const required = ["pickupLocation", "pickupDate", "pickupTime", "returnDate", "returnTime"] as const;
  const hasAllRequired = required.every((k) => !!sp[k]);

  const [timeRange, maxWindowForWidget] = await Promise.all([
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
  ]);

  const resultsKey = hasAllRequired
    ? `${sp.pickupLocation}|${sp.pickupDate}|${sp.pickupTime}|${sp.returnDate}|${sp.returnTime}`
    : "no-params";

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <SearchRevalidator />
      <header className="mb-6">
        <p className="eyebrow">{hasAllRequired ? "AVAILABILITY RESULTS" : "SEARCH FLEET"}</p>
        <h1 className="mt-2 text-ink">
          {hasAllRequired ? (
            <Suspense fallback={<span className="text-stone">Checking availability...</span>}>
              <ResultsHeading sp={sp as Required<SP>} />
            </Suspense>
          ) : (
            "Search available cars."
          )}
        </h1>
        {!hasAllRequired && (
          <p className="mt-3 max-w-xl text-stone">
            Pick your branch, dates, and times to see real-time availability and upfront NZD totals.
          </p>
        )}
      </header>

      <section className="mb-8">
        <SearchWidget
          elevated
          timeRange={timeRange}
          maxBookingWindowDays={maxWindowForWidget}
          initialValues={{
            pickupLocation: sp.pickupLocation,
            returnLocation: sp.returnLocation,
            pickupDate: sp.pickupDate,
            pickupTime: sp.pickupTime,
            returnDate: sp.returnDate,
            returnTime: sp.returnTime,
          }}
        />
      </section>

      {sp.error && (
        <div className="mb-6 rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-sm font-medium text-error">
          {sp.error}
        </div>
      )}

      {hasAllRequired && (
        <Suspense key={resultsKey} fallback={<ResultsSkeleton />}>
          <SearchResults sp={sp as Required<SP>} />
        </Suspense>
      )}
    </div>
  );
}

async function ResultsHeading({ sp }: { sp: Required<SP> }) {
  const result = await findAvailableVehicles({
    pickupLocationName: sp.pickupLocation,
    pickupDate: sp.pickupDate,
    pickupTime: sp.pickupTime,
    returnDate: sp.returnDate,
    returnTime: sp.returnTime,
  });
  const pickupAt = nzDateTimeToUtc(sp.pickupDate, sp.pickupTime);
  const returnAt = nzDateTimeToUtc(sp.returnDate, sp.returnTime);
  const days = computeDays(pickupAt, returnAt);
  const totalFleet = result.available.length + result.unavailable.length;

  return (
    <>
      {result.available.length === 0 && result.unavailable.length > 0
        ? "0 vehicles available for your dates"
        : (
          <>
            {result.available.length} {result.available.length === 1 ? "vehicle" : "vehicles"} available
            {result.unavailable.length > 0 && (
              <span className="text-stone"> - {totalFleet} in fleet</span>
            )}
          </>
        )}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-normal">
        <span className="rounded-full border border-fog bg-white px-3 py-1 font-medium text-ink">
          📍 {sp.pickupLocation}
          {sp.returnLocation && sp.returnLocation !== sp.pickupLocation
            ? ` → ${sp.returnLocation}`
            : ""}
        </span>
        <span className="price-mono rounded-full border border-fog bg-white px-3 py-1 text-stone">
          {sp.pickupDate} {sp.pickupTime} &rarr; {sp.returnDate} {sp.returnTime}
        </span>
        <span className="price-mono rounded-full bg-bush/10 px-3 py-1 font-semibold text-bush">
          {days} {days === 1 ? "day" : "days"}
        </span>
      </div>
    </>
  );
}

async function SearchResults({ sp }: { sp: Required<SP> }) {
  const pickupAt = nzDateTimeToUtc(sp.pickupDate, sp.pickupTime);
  const returnAt = nzDateTimeToUtc(sp.returnDate, sp.returnTime);
  const days = computeDays(pickupAt, returnAt);
  const now = new Date();
  const [maxWindowDays, activeOffers] = await Promise.all([
    getMaxBookingWindowDays(),
    getActiveOffers(),
  ]);
  const maxPickup = new Date(now.getTime() + maxWindowDays * 86_400_000);

  if (pickupAt < now) {
    return (
      <div className="rounded-2xl border border-error/40 bg-error/5 p-8">
        <p className="eyebrow text-error">INVALID DATES</p>
        <h2 className="mt-2 text-xl text-ink">Pickup date is in the past</h2>
        <p className="mt-2 text-sm text-stone">
          The pickup date you selected has already passed in New Zealand time.
          Please choose a future date above.
        </p>
      </div>
    );
  }

  if (pickupAt > maxPickup) {
    return (
      <div className="rounded-2xl border border-error/40 bg-error/5 p-8">
        <p className="eyebrow text-error">OUT OF RANGE</p>
        <h2 className="mt-2 text-xl text-ink">
          Bookings can only be made up to {maxWindowDays} days ahead
        </h2>
        <p className="mt-2 text-sm text-stone">
          The pickup date you selected is{" "}
          {Math.ceil((pickupAt.getTime() - now.getTime()) / 86_400_000)} days away,
          beyond our current booking window. Please choose an earlier date.
        </p>
      </div>
    );
  }

  const { available, unavailable } = await findAvailableVehicles({
    pickupLocationName: sp.pickupLocation,
    pickupDate: sp.pickupDate,
    pickupTime: sp.pickupTime,
    returnDate: sp.returnDate,
    returnTime: sp.returnTime,
  });

  const returnLocationName = sp.returnLocation ?? sp.pickupLocation;
  const returnLocation =
    returnLocationName === sp.pickupLocation
      ? null
      : await prisma.location.findFirst({ where: { name: returnLocationName } });

  const pricedAvailable = await Promise.all(
    available.map(async (v) => {
      const pricing = await computePricing({
        vehicle: { dailyRate: v.dailyRate, oneWayEligible: v.oneWayEligible, categorySlug: v.category.slug },
        pickupDate: pickupAt,
        returnDate: returnAt,
        pickupLocationId: v.locationId,
        returnLocationId: returnLocation?.id ?? v.locationId,
        pickupLocationName: sp.pickupLocation,
        returnLocationName: returnLocationName,
        insuranceTierId: null,
        extras: [],
        promoCode: null,
        customerId: null,
        hasSecondDriver: false,
        now,
      });
      return { vehicle: v, pricing };
    }),
  );
  pricedAvailable.sort((a, b) => a.pricing.total - b.pricing.total);

  return (
    <>
      {activeOffers.length > 0 && (
        <div className="mb-6">
          <DiscountBanner context="search" />
        </div>
      )}

      {available.length === 0 && unavailable.length === 0 && (
        <div className="rounded-2xl border border-fog bg-white p-8 text-center md:p-12">
          <p className="text-ink">No vehicles in our fleet at this location.</p>
          <p className="mt-2 text-sm text-stone">
            Try another branch above, or tell us what you need and we will source it.
          </p>
          <div className="mt-6">
            <Link
              href="/inquire"
              className="inline-block rounded-lg bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark"
            >
              Make an inquiry
            </Link>
          </div>
        </div>
      )}

      {available.length > 0 && (
        <ul className="grid gap-4">
          {pricedAvailable.map(({ vehicle, pricing }) => {
            const qs = new URLSearchParams({
              vehicleId: vehicle.id,
              pickupLocationName: sp.pickupLocation,
              returnLocationName: returnLocationName,
              pickupDate: sp.pickupDate,
              pickupTime: sp.pickupTime,
              returnDate: sp.returnDate,
              returnTime: sp.returnTime,
            }).toString();
            const detailQs = new URLSearchParams({
              pickupLocation: sp.pickupLocation,
              returnLocation: returnLocationName,
              pickupDate: sp.pickupDate,
              pickupTime: sp.pickupTime,
              returnDate: sp.returnDate,
              returnTime: sp.returnTime,
            }).toString();
            const discountAmount = pricing.appliedDiscountAmount;
            const hasDiscount = discountAmount > 0;
            const beforeDiscount = pricing.total + discountAmount;
            return (
              <li key={vehicle.id}>
                <div className="grid gap-5 rounded-2xl border border-fog bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-stone/60 hover:shadow-md sm:grid-cols-[200px_1fr_auto] sm:items-center">
                  <Link
                    href={`/fleet/${vehicle.category.slug}/${vehicle.slug}?${detailQs}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-fog bg-bone"
                    aria-label={`View details for ${vehicle.make} ${vehicle.model}`}
                  >
                    {vehicle.photos[0] && (
                      <Image
                        src={vehicle.photos[0]}
                        alt={`${vehicle.make} ${vehicle.model}`}
                        fill
                        sizes="220px"
                        className="object-cover transition-transform duration-300 hover:scale-105"
                      />
                    )}
                  </Link>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="eyebrow">{vehicle.category.name}</span>
                      <span className="rounded-full bg-bone px-2.5 py-0.5 text-[11px] font-medium text-stone">
                        📍 {vehicle.location.name}
                      </span>
                    </div>
                    <Link
                      href={`/fleet/${vehicle.category.slug}/${vehicle.slug}?${detailQs}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 block"
                    >
                      <h2 className="text-xl font-semibold text-ink transition-colors hover:text-rust">
                        {vehicle.make} {vehicle.model}{" "}
                        <span className="text-base font-normal text-stone">{vehicle.year}</span>
                      </h2>
                    </Link>
                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs text-stone">
                      <span className="rounded-md bg-bone px-2.5 py-1 font-medium text-ink">
                        {vehicle.seats} seats
                      </span>
                      <span className="rounded-md bg-bone px-2.5 py-1 font-medium text-ink">
                        {vehicle.transmission}
                      </span>
                      <span className="rounded-md bg-bone px-2.5 py-1 font-medium text-ink">
                        {vehicle.fuelType}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-fog pt-4 sm:min-w-[215px] sm:border-t-0 sm:pt-0 sm:text-right">
                    {hasDiscount ? (
                      <div className="space-y-1">
                        <p className="price-mono text-xs text-stone line-through">
                          {formatNZD(beforeDiscount)}
                        </p>
                        <p className="price-mono text-2xl font-semibold leading-tight text-rust">
                          {formatNZD(pricing.total)}{" "}
                          <span className="text-xs font-normal text-stone">NZD</span>
                        </p>
                        <p className="inline-block rounded-full bg-success/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">
                          {pricing.appliedDiscountLabel}
                        </p>
                      </div>
                    ) : (
                      <p className="price-mono text-2xl font-semibold leading-tight text-ink">
                        {formatNZD(pricing.total)}{" "}
                        <span className="text-xs font-normal text-stone">NZD</span>
                      </p>
                    )}
                    <p className="price-mono mt-1.5 text-[11px] text-stone">
                      Total for {days} {days === 1 ? "day" : "days"} ({formatNZD(vehicle.dailyRate)}/day base)
                    </p>
                    <div className="mt-3.5 flex flex-col gap-2">
                      <BookingStartLink
                        href={`/booking/new?${qs}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg bg-rust px-4 py-2 text-center text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark"
                      >
                        Book Now
                      </BookingStartLink>
                      <Link
                        href={`/fleet/${vehicle.category.slug}/${vehicle.slug}?${detailQs}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg border border-ink px-4 py-2 text-center text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
                      >
                        Car Details
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {unavailable.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">
              {available.length > 0 ? "Booked on your selected dates" : "Unavailable for these dates"}
            </h2>
            <p className="price-mono text-xs text-stone">
              {unavailable.length} {unavailable.length === 1 ? "vehicle" : "vehicles"}
            </p>
          </div>
          <ul className="grid gap-4">
            {unavailable.map(({ vehicle }) => {
              const inquireQs = new URLSearchParams({
                vehicle: `${vehicle.make} ${vehicle.model}`,
                pickupDate: sp.pickupDate,
                returnDate: sp.returnDate,
                location: sp.pickupLocation,
                source: "overbook",
              }).toString();
              return (
                <li key={vehicle.id}>
                  <div className="grid gap-4 rounded-2xl border border-fog bg-bone/50 p-4 opacity-85 sm:grid-cols-[180px_1fr_auto] sm:items-center">
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-fog bg-fog/40 grayscale">
                      {vehicle.photos[0] && (
                        <Image
                          src={vehicle.photos[0]}
                          alt={`${vehicle.make} ${vehicle.model}`}
                          fill
                          sizes="200px"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div>
                      <p className="eyebrow">{vehicle.category.name}</p>
                      <h3 className="mt-1 text-lg font-semibold text-ink">
                        {vehicle.make} {vehicle.model}{" "}
                        <span className="font-normal text-stone">{vehicle.year}</span>
                      </h3>
                      <p className="mt-1 text-xs text-stone">
                        {vehicle.seats} seats · {vehicle.transmission} · {vehicle.fuelType}
                      </p>
                      <p className="mt-2 inline-block rounded-full bg-warning/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning">
                        Booked on your dates
                      </p>
                    </div>
                    <div className="sm:min-w-[215px] sm:text-right">
                      <Link
                        href={`/inquire?${inquireQs}`}
                        className="inline-block rounded-lg bg-rust px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rust-dark"
                      >
                        Request this vehicle
                      </Link>
                      <p className="mt-2 text-[11px] text-stone">
                        We will follow up on availability
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="mt-8 text-center text-xs text-stone">
        All prices in NZD, GST inclusive. Only one discount applies per booking.
      </p>
    </>
  );
}

function ResultsSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading results">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="grid gap-4 rounded-2xl border border-fog bg-white p-5 sm:grid-cols-[200px_1fr_auto] sm:items-center"
        >
          <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-fog/40" />
          <div className="space-y-2.5">
            <div className="h-3 w-20 animate-pulse rounded bg-fog/40" />
            <div className="h-6 w-52 animate-pulse rounded bg-fog/40" />
            <div className="h-4 w-44 animate-pulse rounded bg-fog/40" />
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="h-7 w-28 animate-pulse rounded bg-fog/40" />
            <div className="h-9 w-36 animate-pulse rounded-lg bg-fog/40" />
          </div>
        </div>
      ))}
    </div>
  );
}

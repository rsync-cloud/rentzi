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

  // Fetch only fast settings in the outer shell - keeps widget rendered
  // even while the heavy results compute.
  const [timeRange, maxWindowForWidget] = await Promise.all([
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
  ]);

  // Stable key forces SearchResults to re-suspend on param change; widget
  // stays mounted because it's outside the Suspense boundary.
  const resultsKey = hasAllRequired
    ? `${sp.pickupLocation}|${sp.pickupDate}|${sp.pickupTime}|${sp.returnDate}|${sp.returnTime}`
    : "no-params";

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <SearchRevalidator />
      <header className="mb-6">
        <p className="eyebrow">{hasAllRequired ? "SEARCH RESULTS" : "SEARCH"}</p>
        <h1 className="mt-2 text-ink">
          {hasAllRequired ? (
            <Suspense fallback={<span className="text-stone">Searching…</span>}>
              <ResultsHeading sp={sp as Required<SP>} />
            </Suspense>
          ) : (
            "Search the fleet."
          )}
        </h1>
        {!hasAllRequired && (
          <p className="mt-3 max-w-xl text-stone">
            Pick a location and dates. We&rsquo;ll show you what&rsquo;s available.
          </p>
        )}
      </header>

      <section className="mb-6 rounded-sm border border-fog bg-bone p-2 md:p-3">
        <SearchWidget
          timeRange={timeRange}
          maxBookingWindowDays={maxWindowForWidget}
          initialValues={
            hasAllRequired
              ? {
                  pickupLocation: sp.pickupLocation,
                  returnLocation: sp.returnLocation,
                  pickupDate: sp.pickupDate,
                  pickupTime: sp.pickupTime,
                  returnDate: sp.returnDate,
                  returnTime: sp.returnTime,
                }
              : undefined
          }
        />
      </section>

      {sp.error && (
        <div className="mb-6 rounded-sm border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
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
              <span className="text-stone"> · {totalFleet} in fleet</span>
            )}
          </>
        )
      }
      <span className="mt-2 block text-sm font-normal text-stone">
        {sp.pickupLocation}
        {sp.returnLocation && sp.returnLocation !== sp.pickupLocation
          ? ` → ${sp.returnLocation}`
          : ""}
        {" · "}
        {sp.pickupDate} → {sp.returnDate} · {days} day{days === 1 ? "" : "s"}
        {" · "}
        <Link href="/" className="text-rust hover:underline">Change dates →</Link>
      </span>
    </>
  );
}

async function SearchResults({ sp }: { sp: Required<SP> }) {
  const pickupAt = nzDateTimeToUtc(sp.pickupDate, sp.pickupTime);
  const returnAt = nzDateTimeToUtc(sp.returnDate, sp.returnTime);
  const days = computeDays(pickupAt, returnAt);
  const now = new Date();
  const maxWindowDays = await getMaxBookingWindowDays();
  const maxPickup = new Date(now.getTime() + maxWindowDays * 86_400_000);

  if (pickupAt < now) {
    return (
      <div className="rounded-sm border border-error/40 bg-error/5 p-8">
        <p className="eyebrow text-error">INVALID DATES</p>
        <h2 className="mt-2 text-xl text-ink">Pickup date is in the past</h2>
        <p className="mt-2 text-sm text-stone">
          The pickup date you selected has already passed in New Zealand time.
          Please choose a future date.
        </p>
        <p className="mt-4">
          <Link href="/" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
            Choose new dates
          </Link>
        </p>
      </div>
    );
  }

  if (pickupAt > maxPickup) {
    return (
      <div className="rounded-sm border border-error/40 bg-error/5 p-8">
        <p className="eyebrow text-error">OUT OF RANGE</p>
        <h2 className="mt-2 text-xl text-ink">
          Bookings can only be made up to {maxWindowDays} days ahead
        </h2>
        <p className="mt-2 text-sm text-stone">
          The pickup date you selected is{" "}
          {Math.ceil((pickupAt.getTime() - now.getTime()) / 86_400_000)} days away,
          beyond our current booking window. Please choose an earlier date.
        </p>
        <p className="mt-4">
          <Link href="/" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
            Choose new dates
          </Link>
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
      <div className="mb-6">
        <DiscountBanner context="search" />
      </div>

      {available.length === 0 && unavailable.length === 0 && (
        <div className="rounded-sm border border-fog bg-white p-8 text-center md:p-12">
          <p className="text-ink">No vehicles in our fleet at this location.</p>
          <p className="mt-2 text-sm text-stone">
            Try a different location, or tell us what you need and we&rsquo;ll source it.
          </p>
          <div className="mt-6">
            <Link
              href="/inquire"
              className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
            >
              Tell us what you need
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
            const discountAmount = pricing.appliedDiscountAmount;
            const hasDiscount = discountAmount > 0;
            const beforeDiscount = pricing.total + discountAmount;
            return (
              <li key={vehicle.id}>
                <div className="grid gap-4 rounded-sm border border-fog bg-white p-4 transition-colors hover:border-stone sm:grid-cols-[160px_1fr_auto] sm:items-center">
                  <Link
                    href={`/fleet/${vehicle.category.slug}/${vehicle.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative block aspect-[16/10] w-full overflow-hidden rounded-sm border border-fog bg-fog/40"
                    aria-label={`View details for ${vehicle.make} ${vehicle.model}`}
                  >
                    {vehicle.photos[0] && (
                      <Image src={vehicle.photos[0]} alt={`${vehicle.make} ${vehicle.model}`} fill sizes="200px" className="object-cover" />
                    )}
                  </Link>
                  <Link
                    href={`/fleet/${vehicle.category.slug}/${vehicle.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <p className="eyebrow">{vehicle.category.name}</p>
                    <h2 className="mt-1 text-lg text-ink hover:text-rust">
                      {vehicle.make} {vehicle.model} <span className="text-stone">{vehicle.year}</span>
                    </h2>
                    <p className="mt-1 text-xs text-stone">
                      {vehicle.seats} seats · {vehicle.transmission} · {vehicle.fuelType}
                    </p>
                  </Link>
                  <div className="sm:min-w-[220px] sm:text-right">
                    {hasDiscount ? (
                      <div className="space-y-1">
                        <p className="text-xs text-stone line-through">{formatNZD(beforeDiscount)}</p>
                        <p className="price-mono text-xl font-medium text-rust leading-tight">
                          {formatNZD(pricing.total)}{" "}<span className="text-xs text-stone">NZD</span>
                        </p>
                        <p className="inline-block rounded-sm bg-success/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-success">
                          {pricing.appliedDiscountLabel}
                        </p>
                      </div>
                    ) : (
                      <p className="price-mono text-xl text-ink leading-tight">
                        {formatNZD(pricing.total)}{" "}<span className="text-xs text-stone">NZD</span>
                      </p>
                    )}
                    <p className="mt-2 text-[11px] text-stone">
                      total for {days} day{days === 1 ? "" : "s"}
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      <BookingStartLink
                        href={`/booking/new?${qs}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-sm bg-rust px-4 py-2 text-center text-sm font-medium text-white transition-colors hover:bg-rust-dark"
                      >
                        Book Now
                      </BookingStartLink>
                      <Link
                        href={`/fleet/${vehicle.category.slug}/${vehicle.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-sm border border-ink px-4 py-2 text-center text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-bone"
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
        <section className="mt-10">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="text-lg text-ink">
              {available.length > 0 ? "Also in our fleet - booked on your dates" : "Booked on your dates"}
            </h2>
            <p className="text-xs text-stone">
              {unavailable.length} vehicle{unavailable.length === 1 ? "" : "s"}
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
                  <div className="grid gap-4 rounded-sm border border-fog bg-bone/40 p-4 opacity-80 sm:grid-cols-[160px_1fr_auto] sm:items-center">
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-fog bg-fog/40 grayscale">
                      {vehicle.photos[0] && (
                        <Image src={vehicle.photos[0]} alt={`${vehicle.make} ${vehicle.model}`} fill sizes="200px" className="object-cover" />
                      )}
                    </div>
                    <div>
                      <p className="eyebrow">{vehicle.category.name}</p>
                      <h3 className="mt-1 text-lg text-ink">
                        {vehicle.make} {vehicle.model}{" "}<span className="text-stone">{vehicle.year}</span>
                      </h3>
                      <p className="mt-1 text-xs text-stone">
                        {vehicle.seats} seats · {vehicle.transmission} · {vehicle.fuelType}
                      </p>
                      <p className="mt-2 inline-block rounded-sm bg-warning/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-warning">
                        Booked on your dates
                      </p>
                    </div>
                    <div className="sm:text-right sm:min-w-[220px]">
                      <Link
                        href={`/inquire?${inquireQs}`}
                        className="inline-block rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
                      >
                        Request this vehicle
                      </Link>
                      <p className="mt-2 text-[11px] text-stone">
                        We&rsquo;ll call you back within a few hours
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
        <div key={i} className="grid gap-4 rounded-sm border border-fog bg-white p-4 sm:grid-cols-[160px_1fr_auto] sm:items-center">
          <div className="aspect-[16/10] w-full animate-pulse rounded-sm bg-fog/40" />
          <div className="space-y-2">
            <div className="h-3 w-20 animate-pulse rounded bg-fog/40" />
            <div className="h-5 w-48 animate-pulse rounded bg-fog/40" />
            <div className="h-3 w-40 animate-pulse rounded bg-fog/40" />
          </div>
          <div className="flex items-end justify-end">
            <div className="h-6 w-24 animate-pulse rounded bg-fog/40" />
          </div>
        </div>
      ))}
    </div>
  );
}

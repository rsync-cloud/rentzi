import Link from "next/link";
import Image from "next/image";
import { findAvailableVehicles } from "@/lib/availability";
import { computePricing, computeDays } from "@/lib/pricing";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";
import { getMaxBookingWindowDays, getSearchTimeRange } from "@/lib/settings";
import { SearchWidget } from "@/components/customer/search-widget";
import { DiscountBanner } from "@/components/customer/discount-banner";
import { SearchRevalidator } from "@/components/customer/search-revalidator";

export const metadata = { title: "Search" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{
    pickupLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    returnDate?: string;
    returnTime?: string;
    error?: string;
  }>;
}) {
  const sp = await searchParams;
  const required = ["pickupLocation", "pickupDate", "pickupTime", "returnDate", "returnTime"] as const;
  const missing = required.filter((k) => !sp[k]);

  const [timeRange, maxWindowForWidget] = await Promise.all([
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
  ]);

  if (missing.length > 0) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
        <header className="mb-8">
          <p className="eyebrow">SEARCH</p>
          <h1 className="mt-2 text-ink">Search the fleet.</h1>
          <p className="mt-3 max-w-xl text-stone">
            Pick a location and dates. We&rsquo;ll show you what&rsquo;s available.
          </p>
        </header>
        <section className="rounded-sm border border-fog bg-bone p-2 md:p-3">
          <SearchWidget
            timeRange={timeRange}
            maxBookingWindowDays={maxWindowForWidget}
          />
        </section>
      </div>
    );
  }

  const params = {
    pickupLocationName: sp.pickupLocation!,
    pickupDate: sp.pickupDate!,
    pickupTime: sp.pickupTime!,
    returnDate: sp.returnDate!,
    returnTime: sp.returnTime!,
  };

  const vehicles = await findAvailableVehicles(params);
  const pickupAt = nzDateTimeToUtc(params.pickupDate, params.pickupTime);
  const returnAt = nzDateTimeToUtc(params.returnDate, params.returnTime);
  const days = computeDays(pickupAt, returnAt);
  const now = new Date();

  // ── Server-side validity checks ──
  const maxWindowDays = await getMaxBookingWindowDays();
  const maxPickup = new Date(now.getTime() + maxWindowDays * 86_400_000);

  if (pickupAt < now) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6">
        <p className="eyebrow text-error">INVALID DATES</p>
        <h1 className="mt-2 text-2xl text-ink">Pickup date is in the past</h1>
        <p className="mt-3 max-w-xl text-sm text-stone">
          The pickup date you selected has already passed in New Zealand time.
          Please choose a future date.
        </p>
        <p className="mt-6">
          <Link href="/" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
            Choose new dates
          </Link>
        </p>
      </div>
    );
  }

  if (pickupAt > maxPickup) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6">
        <p className="eyebrow text-error">OUT OF RANGE</p>
        <h1 className="mt-2 text-2xl text-ink">Bookings can only be made up to {maxWindowDays} days ahead</h1>
        <p className="mt-3 max-w-xl text-sm text-stone">
          The pickup date you selected is {Math.ceil((pickupAt.getTime() - now.getTime()) / 86_400_000)} days away,
          beyond our current booking window. Please choose an earlier date.
        </p>
        <p className="mt-6">
          <Link href="/" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
            Choose new dates
          </Link>
        </p>
      </div>
    );
  }

  const results = await Promise.all(
    vehicles.map(async (v) => {
      const pricing = await computePricing({
        vehicle: { dailyRate: v.dailyRate, oneWayEligible: v.oneWayEligible },
        pickupDate: pickupAt,
        returnDate: returnAt,
        pickupLocationId: v.locationId,
        returnLocationId: v.locationId,
        pickupLocationName: params.pickupLocationName,
        returnLocationName: params.pickupLocationName,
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

  results.sort((a, b) => a.pricing.total - b.pricing.total);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <SearchRevalidator />
      <header className="mb-6">
        <p className="eyebrow">SEARCH RESULTS</p>
        <h1 className="mt-2 text-ink">
          {results.length} {results.length === 1 ? "vehicle" : "vehicles"} available
        </h1>
        <p className="mt-2 text-sm text-stone">
          {params.pickupLocationName} · {sp.pickupDate} → {sp.returnDate} · {days} day{days === 1 ? "" : "s"}
        </p>
        <p className="mt-1 text-xs text-stone">
          <Link href="/" className="text-rust hover:underline">Change dates →</Link>
        </p>
      </header>

      <section className="mb-6 rounded-sm border border-fog bg-bone p-2 md:p-3">
        <SearchWidget
          timeRange={timeRange}
          maxBookingWindowDays={maxWindowForWidget}
          initialValues={{
            pickupLocation: sp.pickupLocation,
            pickupDate: sp.pickupDate,
            pickupTime: sp.pickupTime,
            returnDate: sp.returnDate,
            returnTime: sp.returnTime,
          }}
        />
      </section>

      {sp.error && (
        <div className="mb-6 rounded-sm border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
          {sp.error}
        </div>
      )}

      <div className="mb-6">
        <DiscountBanner context="search" />
      </div>

      {results.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center md:p-12">
          <p className="text-ink">No vehicles available for those dates.</p>
          <p className="mt-2 text-sm text-stone">Try shifting your dates by a day, or contact us below.</p>
          <div className="mt-6">
            <Link href="/inquire" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
              Ask us to check
            </Link>
          </div>
        </div>
      ) : (
        <ul className="grid gap-4">
          {results.map(({ vehicle, pricing }) => {
            const qs = new URLSearchParams({
              vehicleId: vehicle.id,
              pickupLocationName: params.pickupLocationName,
              returnLocationName: params.pickupLocationName,
              pickupDate: params.pickupDate,
              pickupTime: params.pickupTime,
              returnDate: params.returnDate,
              returnTime: params.returnTime,
            }).toString();

            const discountAmount = pricing.appliedDiscountAmount;
            const hasDiscount = discountAmount > 0;
            const beforeDiscount = pricing.total + discountAmount;

            return (
              <li key={vehicle.id}>
                <Link
                  href={`/booking/new?${qs}`}
                  prefetch={false}
                  className="grid gap-4 rounded-sm border border-fog bg-white p-4 hover:border-stone sm:grid-cols-[160px_1fr_auto] sm:items-center"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-fog bg-fog/40">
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
                    <h2 className="mt-1 text-lg text-ink">
                      {vehicle.make} {vehicle.model} <span className="text-stone">{vehicle.year}</span>
                    </h2>
                    <p className="mt-1 text-xs text-stone">
                      {vehicle.seats} seats · {vehicle.transmission} · {vehicle.fuelType}
                    </p>
                  </div>
                  <div className="text-right sm:min-w-[220px]">
                    {hasDiscount ? (
                      <div className="space-y-1">
                        <p className="text-xs text-stone line-through">
                          {formatNZD(beforeDiscount)}
                        </p>
                        <p className="price-mono text-xl font-medium text-rust leading-tight">
                          {formatNZD(pricing.total)}{" "}
                          <span className="text-xs text-stone">NZD</span>
                        </p>
                        <p className="inline-block rounded-sm bg-success/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-success">
                          {pricing.appliedDiscountLabel}
                        </p>
                      </div>
                    ) : (
                      <p className="price-mono text-xl text-ink leading-tight">
                        {formatNZD(pricing.total)}{" "}
                        <span className="text-xs text-stone">NZD</span>
                      </p>
                    )}
                    <p className="mt-2 text-[11px] text-stone">
                      total for {days} day{days === 1 ? "" : "s"}
                    </p>
                    <p className="mt-2 text-xs font-medium text-rust">Select →</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-8 text-center text-xs text-stone">
        All prices in NZD, GST inclusive. Only one discount applies per booking.
      </p>
    </div>
  );
}

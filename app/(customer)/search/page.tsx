import { getCategoryTagBadge, formatCategoryNameAllCaps } from "@/lib/category-tags";
export const dynamic = "force-dynamic";
import { SpecBadges } from "@/components/customer/spec-badges";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { findAvailableCategories } from "@/lib/availability";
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


function renderCategoryTagPills(
  badges: Array<{ id?: string; key?: string; label: string; bgColor?: string | null; textColor?: string | null; badgeClass?: string | null }>,
  className = ""
) {
  if (!badges.length) return null;
  return (
    <div className={`flex flex-col items-start gap-1.5 ${className}`}>
      {badges.map((badge, idx) => {
        const hasCustomColors = Boolean(badge.bgColor && badge.textColor);
        return (
          <span
            key={(badge as { id?: string; key?: string }).id ?? (badge as { key?: string }).key ?? `${badge.label}-${idx}`}
            style={hasCustomColors ? { backgroundColor: badge.bgColor!, color: badge.textColor! } : undefined}
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-2xs ${hasCustomColors ? "" : (badge.badgeClass ?? "")}`}
          >
            {badge.label}
          </span>
        );
      })}
    </div>
  );
}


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
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <SearchRevalidator />
      <header className="mb-6">
        <p className="eyebrow">{hasAllRequired ? "FLEET AVAILABILITY" : "SEARCH FLEET"}</p>
        <h1 className="mt-2 text-ink dark:text-[#F3F6FA]">
          {hasAllRequired ? (
            <Suspense fallback={<span className="text-stone dark:text-slate-300">Checking availability...</span>}>
              <ResultsHeading sp={sp as Required<SP>} />
            </Suspense>
          ) : (
            "Search available categories."
          )}
        </h1>
        {!hasAllRequired && (
          <p className="mt-3 max-w-xl text-stone dark:text-slate-300">
            Pick your branch, dates, and times to see real-time category availability and upfront NZD totals.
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
  const result = await findAvailableCategories({
    pickupLocationName: sp.pickupLocation,
    pickupDate: sp.pickupDate,
    pickupTime: sp.pickupTime,
    returnDate: sp.returnDate,
    returnTime: sp.returnTime,
  });
  const pickupAt = nzDateTimeToUtc(sp.pickupDate, sp.pickupTime);
  const returnAt = nzDateTimeToUtc(sp.returnDate, sp.returnTime);
  const days = computeDays(pickupAt, returnAt);

  return (
    <>
      {result.available.length === 0 ? "0 available options for your dates" : null}
      <div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs font-normal tracking-normal">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-fog bg-white px-3.5 py-1.5 font-semibold tracking-normal text-[#0B3048] dark:border-white/15 dark:bg-[#1A202C] dark:text-[#F3F6FA]">
          <span aria-hidden="true">📍</span>
          <span>{sp.pickupLocation}</span>
          {sp.returnLocation && sp.returnLocation !== sp.pickupLocation && (
            <>
              <span aria-hidden="true">&rarr;</span>
              <span>{sp.returnLocation}</span>
            </>
          )}
        </span>
        <span className="price-mono inline-flex items-center gap-2 rounded-full border border-fog bg-white px-3.5 py-1.5 font-medium tracking-normal text-[#0B3048] dark:border-white/15 dark:bg-[#1A202C] dark:text-slate-200">
          <span>{sp.pickupDate} {sp.pickupTime}</span>
          <span aria-hidden="true">&rarr;</span>
          <span>{sp.returnDate} {sp.returnTime}</span>
        </span>
        <span className="price-mono rounded-full bg-[#0B3048] px-3.5 py-1.5 font-bold tracking-normal text-[#B9F12F]">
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
        <h2 className="mt-2 text-xl text-ink dark:text-[#F3F6FA]">Pickup date is in the past</h2>
        <p className="mt-2 text-sm text-stone dark:text-slate-300">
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
        <h2 className="mt-2 text-xl text-ink dark:text-[#F3F6FA]">
          Bookings can only be made up to {maxWindowDays} days ahead
        </h2>
        <p className="mt-2 text-sm text-stone dark:text-slate-300">
          The pickup date you selected is{" "}
          {Math.ceil((pickupAt.getTime() - now.getTime()) / 86_400_000)} days away,
          beyond our current booking window. Please choose an earlier date.
        </p>
      </div>
    );
  }

  const { available, unavailable } = await findAvailableCategories({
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
    available.map(async (slot) => {
      const pricing = await computePricing({
        vehicle: {
          dailyRate: slot.effectiveDailyRate,
          oneWayEligible: slot.oneWayEligible,
          categorySlug: slot.category.slug,
        },
        pickupDate: pickupAt,
        returnDate: returnAt,
        pickupLocationId: slot.location.id,
        returnLocationId: returnLocation?.id ?? slot.location.id,
        pickupLocationName: sp.pickupLocation,
        returnLocationName: returnLocationName,
        insuranceTierId: null,
        extras: [],
        promoCode: null,
        customerId: null,
        hasSecondDriver: false,
        now,
      });
      return { slot, pricing };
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
        <div className="rounded-3xl border border-fog bg-white p-8 text-center dark:border-white/15 dark:bg-[#151A22] md:p-12">
          <p className="font-semibold text-ink dark:text-[#F3F6FA]">No categories available for this branch and date window.</p>
          <p className="mt-2 text-sm text-stone dark:text-slate-300">
            Try adjusting your dates or switching between Auckland and Hamilton above.
          </p>
          <div className="mt-6">
            <Link
              href="/fleet"
              className="inline-flex h-10 items-center rounded-full bg-[#0B3048] px-5 text-xs font-bold text-[#B9F12F] transition-colors hover:bg-[#072234] dark:bg-[#B9F12F] dark:text-[#0B3048] dark:hover:bg-[#C7F64B]"
            >
              Browse full fleet &rarr;
            </Link>
          </div>
        </div>
      )}

      {available.length > 0 && (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {pricedAvailable.map(({ slot, pricing }) => {
            const qs = new URLSearchParams({
              categoryId: slot.category.id,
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
              <li
                key={slot.category.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-fog bg-white shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0F1217]/30 hover:shadow-xl dark:border-white/15 dark:bg-[#151A22]"
              >
                <Link
                  href={`/fleet/${slot.category.slug}?${detailQs}`}
                  className="relative block aspect-[16/10] w-full overflow-hidden border-b border-fog bg-bone dark:border-white/10 dark:bg-[#1D2430]"
                >
                  {slot.samplePhoto ? (
                    <Image
                        unoptimized
                      src={slot.samplePhoto}
                      alt={slot.category.name}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs font-medium text-stone dark:text-slate-300">
                      {slot.category.vehicleType}
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-full neu-pill px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0F1217]">{slot.category.vehicleType}</span>
                  <div className="absolute right-3 top-3 flex items-center gap-1.5">
                    {(() => {
  const rawTags = (slot.category as { tag?: string | null; tags?: Array<{ id?: string; key?: string; label: string; bgColor?: string | null; textColor?: string | null; badgeClass?: string | null }> }).tags;
  const fallback = getCategoryTagBadge((slot.category as { tag?: string | null }).tag);
  const badges = rawTags && rawTags.length > 0 ? rawTags : (fallback ? [fallback] : []);
  if (!badges.length) return null;
  return (
    <div className="flex flex-col items-end gap-1.5">
      {badges.map((badge, idx) => {
        const hasCustom = Boolean(badge.bgColor && badge.textColor);
        return (
          <span
            key={(badge as { id?: string; key?: string }).id ?? (badge as { key?: string }).key ?? `${badge.label}-${idx}`}
            style={hasCustom ? { backgroundColor: String(badge.bgColor), color: String(badge.textColor) } : undefined}
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-2xs ${hasCustom ? "" : (badge.badgeClass ?? "")}`}
          >
            {badge.label}
          </span>
        );
      })}
    </div>
  );
})()}
                    <span className="rounded-full bg-[#0F1217]/90 px-2.5 py-1 text-[10px] font-bold text-[#46D60C]">
                      📍 {slot.location.name}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col px-6 pt-3 pb-6">
                  <div>
                    <Link
                      href={`/fleet/${slot.category.slug}?${detailQs}`}
                      className="text-lg font-bold text-[#0F1217] hover:underline dark:text-[#F3F6FA]"
                    >
                      {formatCategoryNameAllCaps(slot.category.name)}
                    </Link>
                    <p className="text-xs text-stone dark:text-slate-300">*Or Similar Vehicle</p>
                  </div>

                  {slot.category.description && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-stone dark:text-slate-300">
                      {slot.category.description}
                    </p>
                  )}

                  <SpecBadges
                    seats={slot.category.seats}
                    transmission={slot.category.transmission}
                    fuelType={slot.category.fuelType}
                    fuelAverage={slot.category.fuelAverage}
                    fiveStarSafety={slot.category.fiveStarSafety}
                    className="mt-3.5 flex flex-wrap gap-1.5 text-xs"
                    pillClassName="inline-flex items-center gap-1.5 rounded-full bg-bone px-2.5 py-1 font-medium text-[#0F1217] dark:bg-[#1E2533] dark:text-slate-200"
                    iconClassName="h-3.5 w-3.5 shrink-0 text-bush dark:text-emerald-400"
                  />

                  <div className="mt-auto pt-4">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        {hasDiscount ? (
                          <div>
                            <p className="price-mono text-xs text-stone line-through dark:text-slate-400">
                              {formatNZD(beforeDiscount)}
                            </p>
                            <p className="text-lg font-bold text-[#0B3048] dark:text-[#F2F0EA]">
                              {formatNZD(pricing.total)}{" "}
                              <span className="text-xs font-normal text-stone dark:text-slate-300">NZD</span>
                            </p>
                            <span className="mt-1 inline-block rounded-full bg-[#46D60C]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0F1217] dark:text-[#46D60C]">
                              {pricing.appliedDiscountLabel}
                            </span>
                          </div>
                        ) : (
                          <p className="text-lg font-bold text-[#0B3048] dark:text-[#F2F0EA]">
                            {formatNZD(pricing.total)}{" "}
                            <span className="text-xs font-normal text-stone dark:text-slate-300">NZD</span>
                          </p>
                        )}
                        <p className="price-mono mt-0.5 text-[11px] text-stone dark:text-slate-400">
                          {days} {days === 1 ? "day" : "days"} &middot; {formatNZD(slot.effectiveDailyRate)}/day base
                        </p>
                      </div>

                      <BookingStartLink
                        href={`/booking/new?${qs}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#0B3048] px-5 text-xs font-bold text-[#B9F12F] shadow-xs transition-colors hover:bg-[#072234] dark:bg-[#B9F12F] dark:text-[#0B3048] dark:hover:bg-[#C7F64B]"
                      >
                        Book Now
                      </BookingStartLink>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-8 text-center text-xs text-stone dark:text-slate-400">
        All prices in NZD, GST inclusive. Only one discount applies per booking.
      </p>
    </>
  );
}

function ResultsSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading results">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex flex-col overflow-hidden rounded-3xl border border-fog bg-white dark:border-white/15 dark:bg-[#151A22]"
        >
          <div className="aspect-[16/10] w-full animate-pulse bg-fog/40" />
          <div className="space-y-3 p-6">
            <div className="h-5 w-44 animate-pulse rounded bg-fog/40" />
            <div className="h-3.5 w-32 animate-pulse rounded bg-fog/40" />
            <div className="h-7 w-28 animate-pulse rounded bg-fog/40" />
          </div>
        </div>
      ))}
    </div>
  );
}

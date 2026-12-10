import Link from "next/link";
import Image from "next/image";
import { SearchWidget } from "@/components/customer/search-widget";
import { getCatalogCategories, getLocations, getApprovedReviews } from "@/lib/data";
import { getSearchTimeRange, getMaxBookingWindowDays, getFreeCancellationHours } from "@/lib/settings";
import { getActiveOffers } from "@/lib/discounts";
import { DiscountBanner } from "@/components/customer/discount-banner";
import { formatNZD } from "@/lib/format";
import { JsonLd } from "@/components/seo/json-ld";
import { buildHomeJsonLd } from "@/lib/seo";
import { FadeIn } from "@/components/motion/fade-in";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    categories,
    locations,
    timeRange,
    maxBookingWindowDays,
    reviews,
    reviewStats,
    freeCancelHours,
    activeOffers,
    featuredSetting,
  ] = await Promise.all([
    getCatalogCategories(),
    getLocations(),
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
    getApprovedReviews(3),
    prisma.review
      .aggregate({
        where: { status: "Approved" },
        _avg: { rating: true },
        _count: { _all: true },
      })
      .then((r) => ({
        avg: r._avg.rating ?? 0,
        count: r._count._all,
      })),
    getFreeCancellationHours(),
    getActiveOffers(),
    prisma.setting.findUnique({ where: { key: "featuredCategorySlugs" } }),
  ]);

  const savedFeaturedSlugs = Array.isArray(featuredSetting?.valueJson)
    ? (featuredSetting.valueJson as unknown[]).map(String).filter(Boolean).slice(0, 5)
    : [];
  const matchedFeatured = savedFeaturedSlugs
    .map((slug) => categories.find((c) => c.slug === slug))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const popularCategories =
    matchedFeatured.length > 0 ? matchedFeatured.slice(0, 5) : categories.slice(0, 5);

  const homeJsonLd = await buildHomeJsonLd();

  return (
    <>
      <JsonLd data={homeJsonLd} />

      {/* 1. HERO + PROMINENT FULL-WIDTH TOP SEARCH */}
      <section className="hero-mesh relative z-20 border-b border-fog">
        <div className="mx-auto max-w-[1200px] px-4 pt-10 pb-12 md:px-6 md:pt-14 md:pb-16">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink">
                <span className="h-2 w-2 rounded-full bg-bush" aria-hidden="true" />
                Auckland &amp; Hamilton, NZ
              </span>
              {reviewStats.count > 0 && (
                <Link
                  href="/reviews"
                  className="inline-flex items-center gap-1.5 rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-stone/60"
                >
                  <span className="text-rust" aria-hidden="true">&#9733;</span>
                  <span className="price-mono">{reviewStats.avg.toFixed(1)}</span>
                  <span className="text-stone">({reviewStats.count} reviews)</span>
                </Link>
              )}
            </div>

            <h1 className="mt-4 text-ink">
              Drive NZ,{" "}
              <span className="italic text-bush">zero counter drama.</span>
            </h1>
            <p className="mt-3 max-w-2xl text-base text-stone md:text-lg">
              Upfront NZD pricing with 15% GST included. Pick up in Auckland or Hamilton and hit the road in minutes.
            </p>
          </div>

          {/* Full-width Search Dock */}
          <div className="mt-7">
            <SearchWidget
              heroMode
              elevated
              timeRange={timeRange}
              maxBookingWindowDays={maxBookingWindowDays}
            />
          </div>

          {/* Compact Trust & Quick-Filter Strip */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-stone">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium">
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span className="text-bush" aria-hidden="true">&#10003;</span>
                15% GST &amp; RUC included
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span className="text-bush" aria-hidden="true">&#10003;</span>
                Free cancellation up to {freeCancelHours}h before pickup
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span className="text-bush" aria-hidden="true">&#10003;</span>
                $0 bond with Full Cover
              </span>
            </div>

            <div className="flex items-center gap-3 font-semibold">
              <Link href="/fleet" className="text-ink hover:text-rust">
                Browse {categories.length} categories &rarr;
              </Link>
            </div>
          </div>

          {activeOffers.length > 0 && (
            <div className="mt-5">
              <DiscountBanner context="home" />
            </div>
          )}
        </div>
      </section>

      {/* 2. CURATED FLEET GRID */}
      <section className="border-b border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6 md:py-20">
          <FadeIn>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="eyebrow">POPULAR RIDES</p>
                <h2 className="mt-1.5 text-ink">Pick your category.</h2>
              </div>
              <Link
                href="/fleet"
                className="inline-flex items-center gap-1.5 self-start rounded-full border border-fog bg-white px-4 py-2 text-xs font-bold text-ink transition-colors hover:border-ink sm:self-auto"
              >
                <span>View all {categories.length} categories</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {popularCategories.map((cat) => (
                <article
                  key={cat.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-fog bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-stone/50 hover:shadow-md"
                >
                  <Link
                    href={`/fleet/${cat.slug}`}
                    className="relative block aspect-[16/10] w-full overflow-hidden border-b border-fog bg-bone"
                  >
                    {cat.samplePhoto ? (
                      <Image
                        src={cat.samplePhoto}
                        alt={cat.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-medium text-stone">
                        {cat.vehicleType}
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink shadow-2xs">
                      {cat.vehicleType}
                    </span>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/fleet/${cat.slug}`}
                          className="font-display text-lg font-semibold text-ink hover:text-rust"
                        >
                          {cat.name}
                        </Link>
                        <p className="text-xs text-stone">Or similar in category</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-full bg-bone px-2.5 py-1 font-medium text-ink">
                        {cat.seats} seats
                      </span>
                      <span className="rounded-full bg-bone px-2.5 py-1 font-medium text-ink">
                        {cat.transmission}
                      </span>
                      <span className="rounded-full bg-bone px-2.5 py-1 font-medium text-ink">
                        {cat.fuelType}
                      </span>
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-fog pt-4">
                      <div>
                        <p className="price-mono text-lg font-bold text-ink">
                          {formatNZD(cat.defaultDailyRate)}
                          <span className="text-xs font-normal text-stone">/day</span>
                        </p>
                      </div>
                      <Link
                        href={`/booking/new?categoryId=${encodeURIComponent(cat.id)}`}
                        className="rounded-xl bg-ink px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-rust"
                      >
                        Book now
                      </Link>
                    </div>
                  </div>
                </article>
              ))}

              {/* Explore Full Fleet Tile */}
              <Link
                href="/fleet"
                className="group flex flex-col justify-between rounded-2xl bg-ink p-7 text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                    {categories.length} Categories Live
                  </span>
                  <h3 className="mt-5 font-display text-2xl font-semibold text-white">
                    See the entire fleet
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">
                    Compare hybrids, compact hatchbacks, 7-seat SUVs, and people movers with live specs.
                  </p>
                </div>

                <div className="mt-8 flex items-center justify-between border-t border-white/15 pt-4 text-xs font-bold">
                  <span>Open full catalog</span>
                  <span className="rounded-full bg-rust px-3.5 py-1.5 text-white transition-transform group-hover:translate-x-0.5">
                    Explore &rarr;
                  </span>
                </div>
              </Link>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* 3. HOW IT WORKS + AUCKLAND & HAMILTON BRANCHES */}
      <section className="border-b border-fog bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6 md:py-20">
          <FadeIn>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="eyebrow">FAST &amp; LOCAL</p>
                <h2 className="mt-1.5 text-ink">Book in 60 seconds. Pick up in two cities.</h2>
              </div>
              <Link href="/insurance" className="text-xs font-bold text-rust hover:underline">
                Compare cover &amp; bond options &rarr;
              </Link>
            </div>

            {/* 3 Compact Steps */}
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                ["01", "Search live dates", "Pick Auckland or Hamilton, set times, and see real total prices upfront."],
                ["02", "Choose cover & extras", "Select Standard, Reduced, or Full Cover ($0 bond) plus any extras."],
                ["03", "Confirm & roll", "Pay online or hold a reservation with instant email confirmation."],
              ].map(([step, title, desc]) => (
                <div key={step} className="rounded-2xl border border-fog bg-bone p-5">
                  <span className="price-mono inline-flex h-8 w-8 items-center justify-center rounded-lg bg-bush text-xs font-bold text-white">
                    {step}
                  </span>
                  <h3 className="mt-3.5 text-lg text-ink">{title}</h3>
                  <p className="mt-1.5 text-sm text-stone">{desc}</p>
                </div>
              ))}
            </div>

            {/* Branch Cards */}
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {locations.map((l) => (
                <div
                  key={l.id}
                  className="flex flex-col justify-between rounded-2xl border border-fog bg-bone p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-bush/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-bush">
                        {l.name} Branch
                      </span>
                      <span className="text-xs font-medium text-stone">$75 one-way eligible</span>
                    </div>
                    <h3 className="mt-3 text-xl text-ink">{l.name}</h3>
                    {l.address && (
                      <p className="mt-1.5 text-sm text-stone">{l.address}</p>
                    )}
                    {l.phone && (
                      <p className="mt-1 text-sm font-medium text-ink">
                        <a href={`tel:${l.phone.replace(/\s/g, "")}`} className="hover:text-rust">
                          {l.phone}
                        </a>
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center gap-3 border-t border-fog pt-4">
                    <Link
                      href={`/search?pickupLocation=${encodeURIComponent(l.name)}`}
                      className="rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rust"
                    >
                      Search from {l.name}
                    </Link>
                    <Link
                      href={`/locations/${l.name.toLowerCase()}`}
                      className="ml-auto text-xs font-bold text-bush hover:underline"
                    >
                      Branch info &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* 4. REVIEWS + CUSTOM SOURCING CTA */}
      <section className="bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-6 md:py-20">
          <FadeIn>
            {reviews.length > 0 && (
              <div className="mb-14">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="eyebrow">VERIFIED DRIVERS</p>
                    <h2 className="mt-1.5 text-ink">Real trips, zero fluff.</h2>
                  </div>
                  <Link href="/reviews" className="text-xs font-bold text-rust hover:underline">
                    Read all reviews &rarr;
                  </Link>
                </div>

                <div className="mt-7 grid gap-5 md:grid-cols-3">
                  {reviews.map((r) => (
                    <blockquote
                      key={r.id}
                      className="flex flex-col rounded-2xl border border-fog bg-white p-5"
                    >
                      <p className="text-sm text-rust">
                        {"\u2605".repeat(r.rating)}
                        {"\u2606".repeat(5 - r.rating)}
                      </p>
                      {r.title && <p className="mt-2.5 text-sm font-bold text-ink">{r.title}</p>}
                      {r.body && (
                        <p className="mt-1.5 flex-1 text-sm leading-relaxed text-stone">{r.body}</p>
                      )}
                      <footer className="mt-4 border-t border-fog pt-3 text-xs text-stone">
                        <span className="font-semibold text-ink">
                          {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                        </span>
                        {r.vehicle ? ` · ${r.vehicle.make} ${r.vehicle.model}` : ""}
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </div>
            )}

            {/* Clean Bottom CTA Card */}
            <div className="flex flex-col justify-between gap-6 rounded-3xl bg-bush p-8 text-white md:flex-row md:items-center md:p-11">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-widest text-white/75">
                  NEED SOMETHING SPECIFIC?
                </p>
                <h2 className="mt-2 text-2xl text-white md:text-3xl">
                  EVs, utes, 12-seaters, or multi-week hires.
                </h2>
                <p className="mt-2 text-sm text-white/85">
                  Tell us your dates and vehicle type—our Auckland or Hamilton team will source it for you.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link
                  href="/inquire"
                  className="rounded-xl bg-white px-5 py-3 text-xs font-bold text-ink transition-colors hover:bg-rust hover:text-white"
                >
                  Request a vehicle &rarr;
                </Link>
                <Link
                  href="/faq"
                  className="rounded-xl border border-white/25 px-5 py-3 text-xs font-bold text-white transition-colors hover:bg-white/10"
                >
                  Read FAQs
                </Link>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>
    </>
  );
}

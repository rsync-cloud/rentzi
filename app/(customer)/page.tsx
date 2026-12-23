import { getCategoryTagBadge, formatCategoryNameAllCaps } from "@/lib/category-tags";
import { SpecBadges } from "@/components/customer/spec-badges";
import Link from "next/link";
import Image from "next/image";
import { SearchWidget } from "@/components/customer/search-widget";
import { getCatalogCategories, getLocations, getApprovedReviews, getInsuranceTiers } from "@/lib/data";
import { getSearchTimeRange, getMaxBookingWindowDays, getFreeCancellationHours, getOneWayFeeCents } from "@/lib/settings";
import { getActiveOffers } from "@/lib/discounts";
import { DiscountBanner } from "@/components/customer/discount-banner";
import { formatNZD } from "@/lib/format";
import { JsonLd } from "@/components/seo/json-ld";
import { buildHomeJsonLd } from "@/lib/seo";
import { FadeIn } from "@/components/motion/fade-in";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";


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
    insuranceTiers,
    oneWayFeeCents,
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
    getInsuranceTiers(),
    getOneWayFeeCents(),
  ]);

  const savedFeaturedSlugs = Array.isArray(featuredSetting?.valueJson)
    ? (featuredSetting.valueJson as unknown[]).map(String).filter(Boolean).slice(0, 5)
    : [];
  const matchedFeatured = savedFeaturedSlugs
    .map((slug) => categories.find((c: CatItem) => c.slug === slug))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const popularCategories =
    matchedFeatured.length > 0 ? matchedFeatured.slice(0, 5) : categories.slice(0, 5);

  type CatItem = (typeof categories)[number];
  type LocItem = (typeof locations)[number];
  type RevItem = (typeof reviews)[number];
  type FaqItem = { id: string; question: string; answer: string };

  const zeroBondTier = insuranceTiers.find((t) => t.bond === 0) ?? insuranceTiers[insuranceTiers.length - 1];
  const zeroBondTierName = zeroBondTier?.name ?? "Full Cover";
  const tierNamesList =
    insuranceTiers.length > 1
      ? `${insuranceTiers.slice(0, -1).map((t) => t.name).join(", ")}, or ${insuranceTiers[insuranceTiers.length - 1].name}`
      : insuranceTiers[0]?.name ?? "Full Cover";

  const homeJsonLd = await buildHomeJsonLd();

  const fallbackFaqs = [
    {
      id: "faq-1",
      question: "What is included in the daily rental price?",
      answer:
        "Every Rentzi quote includes 15% GST, Road User Charges (RUC), unlimited kilometres across New Zealand, 24/7 roadside assistance, and Standard Cover.",
    },
    {
      id: "faq-2",
      question: "Can I pick up in Auckland and drop off in Hamilton (or vice versa)?",
      answer:
        "Yes - one-way rentals between our Auckland and Hamilton branches are available with a flat $75 relocation fee shown upfront before you confirm.",
    },
    {
      id: "faq-3",
      question: "How does the $0 bond option work?",
      answer:
        `Select ${zeroBondTierName} during booking to reduce your excess and security bond to $0, with free cancellation up to ` +
        `${freeCancelHours} hours before pickup.`,
    },
  ];

    type FallbackReview = {
    id: string;
    rating: number;
    title: string | null;
    body: string | null;
    customer: { firstName: string; lastName: string | null };
    vehicle: { make: string; model: string } | null;
  };

  const fallbackReviews: FallbackReview[] = [
    {
      id: "rev-fallback-1",
      rating: 5,
      title: "Smooth Auckland pickup & zero hidden fees",
      body: "Booked online in under two minutes, picked up cleanly in Auckland, and returned with no surprise charges.",
      customer: { firstName: "Hannah", lastName: "Patel" },
      vehicle: { make: "Toyota", model: "Yaris Hybrid" },
    },
    {
      id: "rev-fallback-2",
      rating: 5,
      title: "Easy one-way trip to Hamilton",
      body: "Picked up in Auckland and dropped in Hamilton without any counter hassle. Unlimited kms made the weekend trip easy.",
      customer: { firstName: "Liam", lastName: "Fraser" },
      vehicle: { make: "Mazda", model: "CX-5" },
    },
    {
      id: "rev-fallback-3",
      rating: 5,
      title: "Clear pricing and great local support",
      body: "Upfront NZD total with GST and RUC included right from the search screen. Will rent again.",
      customer: { firstName: "Chloe", lastName: "Ngata" },
      vehicle: { make: "Honda", model: "Fit Hybrid" },
    },
  ];

  const displayReviews = reviews.length > 0 ? reviews.slice(0, 3) : fallbackReviews;

  const displayFaqs = fallbackFaqs;

  return (
    <div className="home-neu relative overflow-x-clip">
      <JsonLd data={homeJsonLd} />

      {/* Vibrant #B9F12F Water-Ripple Homepage Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#ECEEF3] dark:bg-[#091E2D]" />

      {/* 1. TITLE / TAGLINE -> SEARCH BAR -> DISCOUNTS INFO */}
      <section className="relative z-20 border-b border-black/[0.04] bg-[#ECEEF3] dark:border-white/[0.05] dark:bg-[#091E2D]">
        <div className="mx-auto w-full max-w-[1520px] px-4 pt-10 pb-14 sm:px-6 lg:px-12 md:pt-14 md:pb-16">
          {/* Title & Tagline */}
          <div className="max-w-none">
            {reviewStats.count > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Link
                  href="/reviews"
                  className="neu-pill inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-[#0B3048] dark:text-[#F2F0EA]"
                >
                  <span aria-hidden="true">&#9733;</span>
                  <span className="price-mono">{reviewStats.avg.toFixed(1)}</span>
                  <span className="text-stone dark:text-slate-300">({reviewStats.count} reviews)</span>
                </Link>
              </div>
            )}

            <div className="relative py-3 lg:pr-40">
              <img
                src="/nz-map-outline.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -top-5 right-2 hidden h-[210px] w-auto -rotate-12 object-contain opacity-[0.35] lg:block"
              />
              <h1 className="relative z-10 text-3xl font-extrabold tracking-tight text-[#0B3048] dark:text-[#F2F0EA] sm:text-4xl lg:whitespace-nowrap lg:text-[42px] xl:text-[48px] lg:leading-[1.12]">
              <span className="inline-block rounded-2xl bg-gradient-to-r from-[#0B3048] to-[#0E5468] px-4 py-1 text-[#B9F12F] shadow-[6px_6px_14px_rgba(11,48,72,0.22),-4px_-4px_10px_rgba(255,255,255,0.85)] dark:from-[#B9F12F] dark:to-[#4CE0B3] dark:text-[#071E2E] dark:shadow-none">
                Discover Aotearoa.
              </span>{" "}
              Open Roads. Endless Adventures.
            </h1>
            <p className="mt-4 text-base font-medium leading-relaxed text-[#2A475C] dark:text-slate-300 md:text-lg">
              On the Road in Minutes with Unlimited Kilometres, Multi-City Pick-Up and Return, and No Hidden Fees. NZ-Owned and Operated, with Local Support on the Ground.
            </p>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-7">
            <SearchWidget
              heroMode
              elevated
              timeRange={timeRange}
              maxBookingWindowDays={maxBookingWindowDays}
              oneWayFeeCents={oneWayFeeCents}
            />
          </div>

          {/* Discounts Info */}
          <div className="mt-6">
            {activeOffers.length > 0 ? <DiscountBanner context="home" /> : null}
          </div>
        </div>
      </section>
      {/* 2. FEATURED FLEET */}
      <section className="relative z-10 border-b border-[#0B3048]/10 bg-[#ECEEF3] dark:border-white/[0.05] dark:bg-[#091E2D]">
        <div className="mx-auto w-full max-w-[1520px] px-4 py-14 sm:px-6 lg:px-12 md:py-18">
          <FadeIn>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#008B8B] dark:text-[#B9F12F]">
                  Our Fleet
                </p>
                <h2 className="mt-1.5 text-2xl font-extrabold text-[#0B3048] dark:text-[#F2F0EA] sm:text-3xl">
                  Built for Aotearoa's Open Roads.
                </h2>
              </div>
              <Link
                href="/fleet"
                className="neu-pill inline-flex h-10 items-center gap-1.5 self-start rounded-full px-5 text-xs font-bold text-[#0B3048] hover:bg-[#0B3048] hover:text-[#B9F12F] dark:text-[#F2F0EA] sm:self-auto"
              >
                <span>View All</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {popularCategories.map((cat: CatItem) => (
                <article
                  key={cat.id}
                  className="home-glass-card group flex flex-col overflow-hidden rounded-3xl transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:shadow-xl"
                >
                  <Link
                    href={`/fleet/${cat.slug}`}
                    className="relative block aspect-[16/10] w-full overflow-hidden border-b border-white/70 dark:border-white/10 bg-white/50"
                  >
                    {cat.samplePhoto ? (
                      <Image
                        src={cat.samplePhoto}
                        alt={formatCategoryNameAllCaps(cat.name)}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-medium text-stone dark:text-slate-300">
                        {cat.vehicleType}
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full neu-pill border border-white/80 dark:border-white/15 bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0B3048] dark:text-[#F2F0EA] shadow-2xs backdrop-blur-md">
                      {cat.vehicleType}
                    </span>
                    {(() => {
  const rawTags = (cat as { tag?: string | null; tags?: Array<{ id?: string; key?: string; label: string; bgColor?: string | null; textColor?: string | null; badgeClass?: string | null }> }).tags;
  const fallback = getCategoryTagBadge((cat as { tag?: string | null }).tag);
  const badges = rawTags && rawTags.length > 0 ? rawTags : (fallback ? [fallback] : []);
  if (!badges.length) return null;
  return (
    <div className="pointer-events-none absolute right-3 top-3 flex max-w-[85%] flex-col items-end gap-1.5">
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
                  </Link>

                  <div className="flex flex-1 flex-col px-6 pt-3 pb-6">
                    <div>
                      <Link
                        href={`/fleet/${cat.slug}`}
                        className="text-lg font-bold text-[#0B3048] dark:text-[#F2F0EA] hover:underline"
                      >
                        {cat.name}
                      </Link>
                      <p className="text-xs text-stone dark:text-slate-300">*Or Similar Vehicle</p>
                    </div>

                    <SpecBadges
                      seats={cat.seats}
                      transmission={cat.transmission}
                      fuelType={cat.fuelType}
                      fuelAverage={cat.fuelAverage}
                      fiveStarSafety={cat.fiveStarSafety}
                      pillClassName="inline-flex items-center gap-1.5 rounded-full border border-white/80 dark:border-white/15 bg-white/80 dark:bg-[#0E3954]/85 px-2.5 py-1 font-medium text-[#0B3048] dark:text-[#F2F0EA]"
                      iconClassName="h-3.5 w-3.5 shrink-0 text-bush dark:text-emerald-300"
                    />

                    <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                      <p className="text-lg font-bold text-[#0B3048] dark:text-[#F2F0EA]">
                        {formatNZD(cat.defaultDailyRate)}
                        <span className="text-xs font-normal text-stone dark:text-slate-300">/day</span>
                      </p>
                      <Link
                        href={`/booking/new?categoryId=${encodeURIComponent(cat.id)}`}
                        prefetch={false}
                        className="neu-cta rounded-full bg-[#0B3048] px-4 py-2.5 text-xs font-bold text-[#B9F12F] hover:bg-[#072234] dark:bg-[#B9F12F] dark:text-[#0B3048] dark:hover:bg-[#C7F64B]"
                      >
                        Book Now
                      </Link>
                    </div>
                  </div>
                </article>
              ))}

              {/* Explore Full Fleet Tile */}
              <Link
                href="/fleet"
                className="group flex flex-col justify-between rounded-3xl border border-white/20 bg-[#0B3048]/95 p-7 text-white shadow-xl backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2xl"
              >
                <div>
                  <h3 className="text-2xl font-bold text-white">
                    See The Entire Fleet
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/80">
                    Compare hybrids, compact hatchbacks, 7-seat SUVs, and people movers with live specs.
                  </p>
                </div>

                <div className="mt-8 flex items-center justify-between border-t border-white/15 pt-4 text-xs font-bold">
                  <span>OPEN FULL CATALOGUE</span>
                  <span className="rounded-full bg-[#B9F12F] px-3.5 py-1.5 text-[#0B3048] dark:text-[#F2F0EA] transition-transform group-hover:translate-x-0.5">
                    Explore &rarr;
                  </span>
                </div>
              </Link>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* 3. ABOUT US */}
      <section className="relative z-10 border-b border-[#0B3048]/10 bg-[#ECEEF3] dark:border-white/[0.05] dark:bg-[#091E2D]">
        <div className="mx-auto w-full max-w-[1520px] px-4 py-14 sm:px-6 lg:px-12 md:py-18">
          <FadeIn>
            <div
              className="relative overflow-hidden rounded-[34px] bg-[#0B3048] bg-cover bg-center p-7 text-white shadow-xl md:p-10"
              style={{ backgroundImage: "url('/For-about-rentzi-landscape.png')" }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B3048]/92 via-[#0B3048]/78 to-[#0B3048]/58"
              />
              <div className="relative z-10">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#B9F12F]">
                    NZ-Owned and Operated
                  </p>
                  <h2 className="mt-2 text-xl font-extrabold leading-tight text-white sm:text-2xl lg:whitespace-nowrap lg:text-[26px] xl:text-[28px]">
                    Born in New Zealand for the{" "}
                    <span className="inline-block rounded-2xl bg-[#B9F12F] px-2.5 py-0.5 text-[#0B3048]">
                      Great Kiwi Road Trip
                    </span>
                  </h2>
                  <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-200 md:text-base">
                    <p>
                      We are a local team based in Auckland and Hamilton, and we know how stressful renting a car can be. So we&apos;ve kept it simple. The price you see is the price you pay, with unlimited kilometres and no hidden extras. Pick-up takes minutes, not hours. Every vehicle is safety-inspected and ready to go, and if you need anything along the way, our local team is just a call away.
                    </p>
                    <p>
                      No surprises, no stress. Easy, honest car hire, so you can focus on the Great Kiwi Road Trip.
                    </p>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href="/about-us"
                      className="inline-flex h-10 items-center rounded-full bg-[#B9F12F] px-5 text-xs font-bold text-[#0B3048] transition-colors hover:bg-[#C7F64B]"
                    >
                      Learn More About Rentzi &rarr;
                    </Link>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
                  {locations.map((l: LocItem) => {
                    const slug = l.name.toLowerCase();
                    const email =
                      slug === "auckland"
                        ? "auckland@rentzi.co.nz"
                        : slug === "hamilton"
                          ? "hamilton@rentzi.co.nz"
                          : `${slug}@rentzi.co.nz`;

                    const hubBgImage =
                      slug === "auckland"
                        ? "/For-about-rentzi-auckland.png"
                        : slug === "hamilton"
                          ? "/For-about-rentzi-hamilton.png"
                          : null;

                    return (
                      <div
                        key={l.id}
                        className="hub-photo-card relative flex flex-col justify-between overflow-hidden rounded-2xl bg-white p-6 text-[#0B3048]"
                      >
                        {hubBgImage && (
                          <img
                            src={hubBgImage}
                            alt=""
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/72 via-white/55 to-white/72"
                        />
                        <div className="relative z-10">
                          <span className="inline-flex rounded-full bg-[#B9F12F] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0B3048]">
                            {l.name} Hub
                          </span>
                          <h3 className="mt-3 text-xl font-bold text-[#0B3048]">
                            {l.name}
                          </h3>
                          {l.address && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#2A475C]">
                              {l.address}
                            </p>
                          )}
                          {l.phone && (
                            <p className="mt-2 text-xs font-bold text-[#0B3048]">
                              <a
                                href={`tel:${l.phone.replace(/\s/g, "")}`}
                                className="hover:underline"
                              >
                                {l.phone}
                              </a>
                            </p>
                          )}
                          <p className="mt-1 break-all text-xs font-semibold text-[#0B3048]">
                            <a
                              href={`mailto:${email}`}
                              className="hover:underline"
                            >
                              {email}
                            </a>
                          </p>
                        </div>

                        <div className="relative z-10 mt-5 border-t border-[#0B3048]/10 pt-3">
                          <Link
                            href={`/locations/${slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#0B3048] underline-offset-4 hover:underline"
                          >
                            View {l.name} Branch &rarr;
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* 3. DIFFERENT-LOCATION RETURNS, NO HIDDEN COSTS, UNLIMITED KMS */}
      <section className="relative z-10 border-b border-[#0B3048]/10 bg-[#ECEEF3] dark:border-white/[0.05] dark:bg-[#091E2D]">
        <div className="mx-auto w-full max-w-[1520px] px-4 py-14 sm:px-6 lg:px-12 md:py-18">
          <FadeIn>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#008B8B] dark:text-[#B9F12F]">
                THE RENTZI DIFFERENCE
              </p>
              <h2 className="mt-1.5 text-2xl font-extrabold text-[#0B3048] dark:text-[#F2F0EA] sm:text-3xl">
                Less Counter Drama. <em className="italic">More Road Trip.</em>
              </h2>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  badge: "FLEXIBLE BOOKING",
                  title: "Free Cancellation",
                  desc: "Plans change. Cancel free of charge up to 48 hours before pick-up, no questions asked.",
                },
                {
                  badge: "OPEN ROAD",
                  title: "Unlimited Kilometres",
                  desc: "From the far North to the deep South, explore every corner of New Zealand with no per-kilometre charges.",
                },
                {
                  badge: "MULTI-CITY",
                  title: "Different Return Location",
                  desc: "Pick up in Auckland and return in Hamilton, or the other way around, for a flat transparent one-way fee as shown at the time of booking",
                },
                {
                  badge: "LOCAL SUPPORT",
                  title: "Real Kiwi Support",
                  desc: "NZ-owned and operated, with a local team in Auckland and Hamilton just a call away.",
                },
              ].map((item) => (
                <div key={item.title} className="home-glass-card flex flex-col justify-between rounded-3xl p-6">
                  <div>
                    <span className="inline-flex rounded-full bg-[#0B3048] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#B9F12F]">
                      {item.badge}
                    </span>
                    <h3 className="mt-4 text-lg font-bold text-[#0B3048] dark:text-[#F2F0EA]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-stone dark:text-slate-300">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* 5. BOOKING IN 60 SECONDS (01, 02, 03) */}
      <section className="overflow-hidden relative z-10 border-b border-[#0B3048]/10 bg-[#ECEEF3] dark:border-white/[0.05] dark:bg-[#091E2D]">
        <img
          src="/rentzi-map-route.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55 dark:opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#ECEEF3]/45 via-[#ECEEF3]/20 to-[#ECEEF3]/45 dark:from-[#091E2D]/55 dark:via-[#091E2D]/35 dark:to-[#091E2D]/55"
        />
        <div className="relative z-10 mx-auto w-full max-w-[1520px] px-4 py-14 sm:px-6 lg:px-12 md:py-18">
          <FadeIn>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#008B8B] dark:text-[#B9F12F]">
                  THREE SIMPLE STEPS
                </p>
                <h2 className="mt-1.5 text-2xl font-extrabold text-[#0B3048] dark:text-[#F2F0EA] sm:text-3xl">
                  From Click to Keys in 60 Seconds
                </h2>
              </div>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {[
                ["01", "Find Your Car", "Choose Auckland or Hamilton, set your dates and times, and see real total prices upfront with live availability."],
                ["02", "Choose Your Cover & Extras", "Pick Limited, Partial or Full Cover Protection Plan, then add any extras you need for the trip."],
                ["03", "Confirm & Roll", "Pay online or hold your reservation, with instant email confirmation. Plans change? Cancel free up to 48 hours before pick-up."],
              ].map(([step, title, desc]) => (
                <div key={step} className="rounded-3xl bg-[#0B3048] p-6 text-white shadow-xl transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-2xl">
                  <span className="price-mono inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#B9F12F] text-xs font-bold text-[#0B3048]">
                    {step}
                  </span>
                  <h3 className="mt-3.5 text-lg font-bold text-white">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{desc}</p>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* 6. REVIEWS */}
      <section className="relative z-10 border-[#0B3048]/10">
          <div className="mx-auto w-full max-w-[1520px] px-4 py-14 sm:px-6 lg:px-12 md:py-18">
            <FadeIn>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#008B8B] dark:text-[#B9F12F]">
                    TALES FROM THE ROAD
                  </p>
                  <h2 className="mt-1.5 text-2xl font-extrabold text-[#0B3048] dark:text-[#F2F0EA] sm:text-3xl">
                    Every Car Has a Story. Here Are a Few.
                  </h2>
                </div>
                <Link
                  href="/reviews"
                  className="neu-pill inline-flex h-10 items-center gap-1.5 self-start rounded-full px-5 text-xs font-bold text-[#0B3048] hover:bg-[#0B3048] hover:text-[#B9F12F] dark:text-[#F2F0EA] sm:self-auto"
                >
                  <span>Read All Reviews</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>

              <div className="mt-7 grid gap-6 md:grid-cols-3">
                {displayReviews.map((r) => (
                  <blockquote
                    key={r.id}
                    className="home-glass-card flex flex-col rounded-3xl p-6"
                  >
                    <p className="text-sm text-[#0B3048] dark:text-[#F2F0EA]">
                      {"\u2605".repeat(r.rating)}
                      {"\u2606".repeat(5 - r.rating)}
                    </p>
                    {r.title && <p className="mt-2.5 text-sm font-bold text-[#0B3048] dark:text-[#F2F0EA]">{r.title}</p>}
                    {r.body && (
                      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-stone dark:text-slate-300">{r.body}</p>
                    )}
                    <footer className="mt-4 border-t border-black/5 pt-3 text-xs text-stone dark:text-slate-300">
                      <span className="font-semibold text-[#0B3048] dark:text-[#F2F0EA]">
                        {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                      </span>
                      {r.vehicle ? ` · ${r.vehicle.make} ${r.vehicle.model}` : ""}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </FadeIn>
          </div>
        </section>

      {/* 7. 3 FAQs */}
      <section className="relative z-10 bg-[#ECEEF3] dark:bg-[#091E2D]">
        <div className="mx-auto w-full max-w-[1520px] px-4 py-14 sm:px-6 lg:px-12 md:py-18">
          <FadeIn>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#008B8B] dark:text-[#B9F12F]">
                  FREQUENTLY ASKED QUESTIONS
                </p>
                <h2 className="mt-1.5 text-2xl font-extrabold text-[#0B3048] dark:text-[#F2F0EA] sm:text-3xl">All Your Questions, Answered.</h2>
              </div>
              <Link
                href="/faq"
                className="neu-pill inline-flex h-10 items-center gap-1.5 self-start rounded-full px-5 text-xs font-bold text-[#0B3048] hover:bg-[#0B3048] hover:text-[#B9F12F] dark:text-[#F2F0EA] sm:self-auto"
              >
                <span>View All FAQs</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {displayFaqs.map((item: FaqItem, idx: number) => (
                <div key={item.id} className="flex flex-col justify-between rounded-3xl bg-[#0B3048] p-6 text-white shadow-xl transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-2xl">
                  <div>
                    <span className="price-mono inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#B9F12F] text-[11px] font-bold text-[#0B3048]">
                      Q{idx + 1}
                    </span>
                    <h3 className="mt-3 text-base font-bold text-white">{item.question}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-200">{item.answer}</p>
                  </div>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}

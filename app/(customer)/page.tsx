import { getBranchMeta } from "@/lib/location-links";
import Link from "next/link";
import { Underline } from "@/components/brand/underline";
import { SearchWidget } from "@/components/customer/search-widget";
import { TrustBadges } from "@/components/customer/trust-badges";
import { FeaturedFleetTabs } from "@/components/customer/featured-fleet-tabs";
import { HeroShowcase } from "@/components/customer/hero-showcase";
import { RoadDivider } from "@/components/motion/road-divider";
import { SectionHeading } from "@/components/customer/section-heading";
import { DiscountBanner } from "@/components/customer/discount-banner";
import { TowStrapTop } from "@/components/ui/tow-strap-top";
import { getFeaturedVehicles, getHeroSpotlightVehicles, getLocations, getInsuranceTiers, getApprovedReviews } from "@/lib/data";
import { getSearchTimeRange, getMaxBookingWindowDays, getFreeCancellationHours } from "@/lib/settings";
import { getActiveOffers } from "@/lib/discounts";
import { formatNZD } from "@/lib/format";
import { JsonLd } from "@/components/seo/json-ld";
import { buildHomeJsonLd, buildFaqJsonLd } from "@/lib/seo";
import { FadeIn } from "@/components/motion/fade-in";
import { prisma } from "@/lib/prisma";

const faqs = [
  { q: "How old do I need to be to hire a car?", a: "You must be at least 20 years old and hold a full, current driver licence from New Zealand or an accepted overseas country." },
  { q: "Can I pick up in Auckland and return in Hamilton?", a: "Yes. One-way rentals between Auckland and Hamilton carry a flat $75 fee." },
  { q: "What is your cancellation policy?", a: "Free cancellation is available up to a set window before pickup, with partial refunds for later cancellations. See /cancellation-policy for the current terms." },
  { q: "Do you require a bond?", a: "A bond is required at pickup. The amount depends on your insurance tier - zero bond if you choose Simply Better." },
  { q: "Can I add an additional driver?", a: "Yes, for $10 per day. The second driver must be present at pickup with their licence." },
];

export default async function HomePage() {
  const [vehicles, spotlightItems, locations, tiers, timeRange, maxBookingWindowDays, reviews, reviewStats, freeCancelHours, activeOffers] = await Promise.all([
    getFeaturedVehicles(6),
    getHeroSpotlightVehicles(),
    getLocations(),
    getInsuranceTiers(),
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
  ]);

  const homeJsonLd = await buildHomeJsonLd();
  const faqJsonLd = buildFaqJsonLd(faqs);

  return (
    <>
      <JsonLd data={homeJsonLd} />
      <JsonLd data={faqJsonLd} />

      {/* Asymmetric Split Hero + Overlapping Glass Search Dock (z-20 so calendar/time popovers float above sections below) */}
      <section className="paper-grain hero-mesh relative z-20 border-b border-fog">
        <div className="mx-auto max-w-[1200px] px-4 pt-9 pb-8 md:px-6 md:pt-14 md:pb-10">
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-bush/25 bg-white/85 px-3.5 py-1.5 text-xs font-medium text-ink shadow-2xs backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-bush" aria-hidden="true" />
                <span>New Zealand Car Rental - Auckland &amp; Hamilton</span>
              </div>

              <h1 className="mt-5 max-w-2xl text-ink">
                The road is yours.{" "}
                <span className="relative inline-block">
                  We handle the car.
                  <Underline className="absolute -bottom-2 left-0 h-3 w-full text-rust" />
                </span>
              </h1>

              {/* Key trust & rating bar */}
              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-stone">
                {reviewStats.count > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-rust" aria-hidden="true">★★★★★</span>
                    <span>
                      <strong className="font-semibold text-ink">{reviewStats.avg.toFixed(1)}/5</strong>{" "}
                      from {reviewStats.count} verified driver{reviewStats.count === 1 ? "" : "s"}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <span className="price-mono font-semibold text-ink">$0</span>
                  <span>bond on Simply Better</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="price-mono font-semibold text-ink">$75</span>
                  <span>flat one-way AKL - HLZ</span>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/fleet"
                  className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-bone shadow-xs transition-all duration-200 hover:opacity-90"
                >
                  <span>Browse the fleet</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
                <Link
                  href="/quote"
                  className="inline-flex items-center gap-2 rounded-xl border border-fog bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors duration-200 hover:border-stone"
                >
                  Get an instant quote
                </Link>
              </div>
            </div>

            {/* Right Interactive Fleet Showcase Deck */}
            <div className="lg:col-span-5">
              <HeroShowcase items={spotlightItems} />
            </div>
          </div>

          {/* Floating Search Dock */}
          <div className="mt-7 md:mt-8">
            <SearchWidget
              elevated
              timeRange={timeRange}
              maxBookingWindowDays={maxBookingWindowDays}
            />
          </div>
        </div>
      </section>

      {/* Compact Animated Offers Strip - only render if there are active offers */}
      {activeOffers.length > 0 && (
        <section className="relative z-10 border-b border-fog bg-bone">
          <div className="mx-auto max-w-[1200px] px-4 py-3.5 md:px-6">
            <DiscountBanner context="home" />
          </div>
        </section>
      )}

      <TrustBadges freeCancelHours={freeCancelHours} />

      {/* Featured fleet with interactive category tabs */}
      <section className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-24">
        <FadeIn>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              eyebrow="FEATURED FLEET"
              title={<>Cars chosen for <em className="font-display italic">New Zealand roads</em>.</>}
              underline
            />
            <Link
              href="/fleet"
              className="inline-flex items-center gap-1.5 rounded-lg border border-fog bg-white px-4 py-2 text-sm font-semibold text-rust transition-colors hover:border-rust"
            >
              <span>View all vehicles</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
          <FeaturedFleetTabs vehicles={vehicles} />
        </FadeIn>
      </section>

      <RoadDivider />

      {/* Why FernDrive - Asymmetric Bento Grid */}
      <section className="border-y border-fog bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-24">
          <FadeIn>
            <SectionHeading eyebrow="WHY FERNDRIVE" title="Straightforward by design." underline />
            <div className="mt-12 grid gap-6 lg:grid-cols-12">
              {/* Primary Bush Green Bento Card */}
              <div className="flex flex-col justify-between rounded-2xl bg-bush p-8 text-bone shadow-sm lg:col-span-6 dark:bg-bush-dark">
                <div>
                  <span className="inline-block rounded-full bg-bone/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-bone">
                    All-inclusive pricing
                  </span>
                  <h3 className="mt-5 text-2xl text-bone md:text-3xl">
                    No hidden fees at the counter. Ever.
                  </h3>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-bone/85">
                    The total shown online includes 15% NZ GST, standard road user charges,
                    and transparent excess options - no surprise airport surcharges or admin fees.
                  </p>
                </div>
                <div className="mt-8 grid grid-cols-3 gap-3 border-t border-bone/15 pt-6">
                  <div>
                    <p className="price-mono text-xl font-semibold text-bone">15%</p>
                    <p className="mt-0.5 text-xs text-bone/75">GST included</p>
                  </div>
                  <div>
                    <p className="price-mono text-xl font-semibold text-bone">$0</p>
                    <p className="mt-0.5 text-xs text-bone/75">Admin charges</p>
                  </div>
                  <div>
                    <p className="price-mono text-xl font-semibold text-bone">3 tiers</p>
                    <p className="mt-0.5 text-xs text-bone/75">Clear cover</p>
                  </div>
                </div>
              </div>

              {/* Right Column Stacked Bento Cards */}
              <div className="grid gap-6 sm:grid-cols-2 lg:col-span-6">
                {/* Interactive One-Way Route Card */}
                <div className="group flex flex-col justify-between rounded-2xl border border-fog bg-bone p-6 transition-colors hover:border-stone/60">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-stone">
                      <span>Auckland</span>
                      <span className="price-mono rounded-full bg-rust/10 px-2 py-0.5 text-rust">
                        $75 flat
                      </span>
                      <span>Hamilton</span>
                    </div>
                    <div className="relative mt-3 flex items-center justify-between py-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-bush" />
                      <div className="relative mx-2 h-0.5 flex-1 bg-fog">
                        <span className="absolute -top-2 left-2 text-rust transition-all duration-700 ease-out group-hover:left-[calc(100%-1.25rem)]">
                          <svg viewBox="0 0 24 12" fill="currentColor" className="h-3 w-5" aria-hidden="true">
                            <path d="M1 9L2 6.5L6 5.5L9 3H16L19 5.5L22 6.5L23 9H20.5A2 2 0 0 1 16.5 9H8.5A2 2 0 0 1 4.5 9H1Z" />
                          </svg>
                        </span>
                      </div>
                      <span className="h-2.5 w-2.5 rounded-full bg-rust" />
                    </div>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-xl text-ink">Two locations, one island</h3>
                    <p className="mt-2 text-sm leading-relaxed text-stone">
                      Pick up in Auckland, drop in Hamilton - or the reverse - for a flat $75 one-way fee.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-fog bg-bone p-6 transition-colors hover:border-stone/60">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-fog bg-white">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5 text-rust" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                    </svg>
                  </div>
                  <div className="mt-6">
                    <h3 className="text-xl text-ink">Real people on the phone</h3>
                    <p className="mt-2 text-sm leading-relaxed text-stone">
                      If we&rsquo;re out checking in a vehicle, we call back - usually within the hour.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-fog bg-bone p-6 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="eyebrow text-rust">CUSTOM SOURCING DESK</p>
                      <h3 className="mt-1 text-xl text-ink">Need a 7-seater, ute, EV, or long-term lease?</h3>
                      <p className="mt-1.5 text-sm text-stone">
                        Beyond our live online fleet, our team sources specialist vehicles across the North Island.
                      </p>
                    </div>
                    <Link
                      href="/inquire"
                      className="shrink-0 rounded-lg border border-ink bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
                    >
                      Request a vehicle &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* How it works - Aligned to Current 3-Step Booking Flow */}
      <section className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-24">
        <FadeIn>
          <SectionHeading eyebrow="HOW IT WORKS" title="Three steps. That's it." underline />
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              [
                "01",
                "Search & select your vehicle",
                "Choose Auckland or Hamilton, set your pickup and return times, and compare live available cars with upfront total pricing.",
              ],
              [
                "02",
                "Tailor cover, extras & driver details",
                "Pick your insurance tier, add extras or one-way drop-off, and fill in primary (and optional second) driver details.",
              ],
              [
                "03",
                "Review, accept & confirm",
                "Check your itemised total, apply any promo code, accept the rental terms, and pay online or reserve with instant email confirmation.",
              ],
            ].map(([n, t, b]) => (
              <li
                key={n}
                className="group relative rounded-2xl border border-fog bg-white p-6 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-stone/50 hover:shadow-md"
              >
                <span className="price-mono inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rust/10 text-sm font-semibold text-rust transition-colors group-hover:bg-rust group-hover:text-white">
                  {n}
                </span>
                <h3 className="mt-5 text-xl text-ink">{t}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-stone">{b}</p>
              </li>
            ))}
          </ol>
        </FadeIn>
      </section>

      {/* Locations */}
      <section className="border-y border-fog bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-24">
          <FadeIn>
            <SectionHeading eyebrow="WHERE WE ARE" title="Auckland and Hamilton." underline />
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {locations.map((l) => (
                <div key={l.id} className="flex flex-col justify-between rounded-2xl border border-fog bg-bone p-7 transition-colors hover:border-stone/50">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-bush/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-bush">
                        <span className="h-1.5 w-1.5 rounded-full bg-bush" aria-hidden="true" />
                        {l.name} Branch
                      </span>
                    </div>
                    <h3 className="mt-4 text-2xl text-ink">{l.name}</h3>
                    {l.address && (
                      <p className="mt-2 text-sm font-medium">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.address)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-start gap-2 text-ink hover:text-rust hover:underline"
                        >
                          <span aria-hidden="true">📍</span>
                          <span>{l.address}</span>
                        </a>
                      </p>
                    )}
                    {l.phone && (
                      <p className="mt-1.5 text-sm text-stone">
                        <a
                          href={`tel:${l.phone.replace(/\s/g, "")}`}
                          className="inline-flex items-center gap-2 text-ink hover:text-rust hover:underline"
                        >
                          <span aria-hidden="true">📞</span>
                          <span>{l.phone}</span>
                        </a>
                      </p>
                    )}
                    <p className="mt-4 text-sm leading-relaxed text-stone">{l.shuttleInfo}</p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-fog pt-5">
                    <Link
                      href={`/search?pickupLocation=${encodeURIComponent(l.name)}`}
                      className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-bone transition-opacity hover:opacity-90"
                    >
                      Search from {l.name}
                    </Link>
                    <Link
                      href={`/locations/${l.name.toLowerCase()}`}
                      className="text-xs font-semibold text-rust hover:underline"
                    >
                      Branch details &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Reviews */}
      <section className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-24">
        <FadeIn>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <SectionHeading eyebrow="REVIEWS" title="From people who drove with us." underline />
            {reviewStats.count > 0 && (
              <div className="inline-flex items-center gap-3 rounded-full border border-fog bg-white px-4 py-2 shadow-2xs">
                <span className="text-rust" aria-hidden="true">★★★★★</span>
                <span className="price-mono font-semibold text-ink">{reviewStats.avg.toFixed(1)}</span>
                <span className="text-xs text-stone">
                  from {reviewStats.count} review{reviewStats.count === 1 ? "" : "s"}
                </span>
              </div>
            )}
          </div>

          {reviews.length > 0 ? (
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {reviews.map((r) => (
                <blockquote key={r.id} className="flex flex-col rounded-2xl border border-fog bg-white p-6 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-rust">
                      {"\u2605".repeat(r.rating)}
                      {"\u2606".repeat(5 - r.rating)}
                    </p>
                    <span className="rounded-full bg-bone px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone">
                      Verified Trip
                    </span>
                  </div>
                  {r.title && <p className="mt-3 text-base font-semibold text-ink">{r.title}</p>}
                  {r.body && <p className="mt-2 flex-1 text-sm leading-relaxed text-stone">{r.body}</p>}
                  <footer className="mt-5 border-t border-fog/70 pt-3 text-xs text-stone">
                    <span className="font-semibold text-ink">
                      {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                    </span>
                    {r.vehicle ? ` - ${r.vehicle.make} ${r.vehicle.model}` : ""}
                  </footer>
                  {r.adminResponse && (
                    <div className="mt-3 rounded-lg bg-bone p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-bush">FernDrive response</p>
                      <p className="mt-1 text-xs text-stone">{r.adminResponse}</p>
                    </div>
                  )}
                </blockquote>
              ))}
            </div>
          ) : (
            <div className="mt-12 rounded-2xl border border-fog bg-white p-8 text-center text-sm text-stone">
              No reviews yet. Be the first to review a rental!
            </div>
          )}

          <div className="mt-8">
            <Link href="/reviews" className="text-sm font-semibold text-rust hover:underline">
              Read all reviews &rarr;
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* Insurance */}
      <section className="border-t border-fog bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-24">
          <FadeIn>
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <SectionHeading eyebrow="INSURANCE" title="Three tiers. Pick one." underline />
              <Link href="/insurance" className="text-sm font-semibold text-rust hover:underline">
                Compare all tiers in detail &rarr;
              </Link>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {tiers.map((tier) => (
                <div
                  key={tier.id}
                  className={`relative flex flex-col rounded-2xl border p-7 transition-all duration-300 hover:-translate-y-0.5 ${
                    tier.popular
                      ? "border-2 border-rust bg-bone shadow-md"
                      : "border-fog bg-bone/50 hover:shadow-sm"
                  }`}
                >
                  {tier.popular && (
                    <span className="mb-3 inline-block w-fit rounded-full bg-rust px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      Most Chosen
                    </span>
                  )}
                  <h3 className="text-2xl text-ink">{tier.name}</h3>
                  <p className="price-mono mt-4 text-3xl font-semibold text-ink">
                    {formatNZD(tier.pricePerDay)}
                    <span className="ml-1 font-sans text-sm font-normal text-stone">/day</span>
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-md border border-fog bg-white px-2.5 py-1 text-xs font-medium text-ink">
                      Excess {formatNZD(tier.excess)}
                    </span>
                    <span className="rounded-md border border-fog bg-white px-2.5 py-1 text-xs font-medium text-ink">
                      Bond {formatNZD(tier.bond)}
                    </span>
                  </div>
                  <ul className="mt-5 space-y-2 border-t border-fog pt-4 text-sm text-stone">
                    {tier.inclusions.map((i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-0.5 text-bush" aria-hidden="true">&#10003;</span>
                        <span>{i}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* FAQ - Modern Card Accordions */}
      <section className="border-t border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-24">
          <FadeIn>
            <SectionHeading eyebrow="FAQ" title="Questions we get asked." underline />
            <div className="mt-10 max-w-3xl space-y-3">
              {faqs.map((f) => (
                <details
                  key={f.q}
                  className="group rounded-xl border border-fog bg-white px-6 py-4 transition-colors open:border-stone/50"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    <span>{f.q}</span>
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bone text-lg text-rust transition-transform duration-200 group-open:rotate-45"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <dd className="mt-3 max-w-2xl border-t border-fog/70 pt-3 text-sm leading-relaxed text-stone">
                    {f.a}
                  </dd>
                </details>
              ))}
            </div>
            <p className="mt-8 text-sm text-stone">
              <Link href="/faq" className="font-semibold text-rust hover:underline">
                See all FAQs &rarr;
              </Link>
            </p>
          </FadeIn>
        </div>
      </section>

      {/* Inquiry CTA */}
      <section className="mx-auto max-w-[1200px] px-4 pt-6 md:px-6">
        <FadeIn>
          <div className="overflow-hidden rounded-3xl bg-bush px-8 py-14 text-bone shadow-lg md:px-14 md:py-20 dark:bg-white dark:text-ink">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-bone/80 dark:text-ink/70">
              CAN&rsquo;T SEE WHAT YOU NEED?
            </p>
            <h2 className="mt-4 max-w-2xl">
              People movers, utes, EVs, long-term - we source on request.
            </h2>
            <p className="mt-4 max-w-xl text-bone/90 dark:text-ink/80">
              Leave your number and dates, and our Auckland or Hamilton desk will call you back within a few hours.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/inquire"
                className="inline-flex items-center gap-2 rounded-lg bg-bone px-6 py-3.5 text-sm font-semibold text-bush transition-opacity duration-200 hover:opacity-90 dark:bg-ink dark:text-bone"
              >
                <span>Make an inquiry</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
              <Link
                href="/quote"
                className="inline-flex items-center gap-2 rounded-lg border border-bone/30 px-6 py-3.5 text-sm font-semibold text-bone transition-colors hover:bg-bone/10 dark:border-ink/25 dark:text-ink dark:hover:bg-ink/5"
              >
                Get an instant quote
              </Link>
            </div>
          </div>
        </FadeIn>
      </section>

      {/* Floating Tow-Strap Scroll-to-Top Button */}
      <TowStrapTop />
    </>
  );
}

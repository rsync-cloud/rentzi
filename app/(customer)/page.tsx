import Link from "next/link";
import { Underline } from "@/components/brand/underline";
import { SearchWidget } from "@/components/customer/search-widget";
import { TrustBadges } from "@/components/customer/trust-badges";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { SectionHeading } from "@/components/customer/section-heading";
import { DiscountBanner } from "@/components/customer/discount-banner";
import { getFeaturedVehicles, getLocations, getInsuranceTiers, getApprovedReviews } from "@/lib/data";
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

const whyItems = [
  {
    title: "No hidden fees",
    body: "The price you see is the price you pay. GST included, no cleaning charge, no admin fee.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5 text-rust" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 5.591-4.409 10.128-9 10.952C7.409 22.128 3 17.591 3 12c0-5.526 4.409-10 9-10s9 4.474 9 10z" />
      </svg>
    ),
  },
  {
    title: "Two locations, one island",
    body: "Pick up in Auckland, drop in Hamilton. Or the reverse. Flat $75 one-way.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5 text-rust" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
      </svg>
    ),
  },
  {
    title: "Real people on the phone",
    body: "If you can't reach us, it's because we're out checking in a car. We call back - usually within the hour.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5 text-rust" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
      </svg>
    ),
  },
];

export default async function HomePage() {
  const [vehicles, locations, tiers, timeRange, maxBookingWindowDays, reviews, reviewStats, freeCancelHours, activeOffers] = await Promise.all([
    getFeaturedVehicles(6),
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

      {/* Hero - above fold, no animation */}
      <section className="paper-grain border-b border-fog">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-16 md:grid-cols-12 md:px-6 md:py-24">
          <div className="md:col-span-8 md:col-start-2">
            <p className="eyebrow">NEW ZEALAND CAR RENTAL</p>
            <h1 className="mt-4 max-w-2xl">
              The road is yours.{" "}
              <span className="relative inline-block">
                We handle the car.
                <Underline className="absolute -bottom-2 left-0 h-3 w-full text-rust" />
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-stone">
              Auckland and Hamilton. A fixed fleet you can book online, and a
              sourcing desk for everything else.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/fleet"
                className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-bone"
              >
                Browse the fleet &rarr;
              </Link>
              <Link
                href="/quote"
                className="rounded-sm border border-fog px-5 py-2.5 text-sm font-medium text-stone transition-colors hover:border-stone hover:text-ink"
              >
                Get an instant quote
              </Link>
            </div>

            {reviewStats.count > 0 && (
              <p className="mt-8 flex items-center gap-2 text-sm text-stone">
                <span className="text-rust" aria-hidden="true">★★★★★</span>
                <span>
                  <strong className="text-ink">{reviewStats.avg.toFixed(1)}</strong> from{" "}
                  {reviewStats.count} customer{reviewStats.count === 1 ? "" : "s"}
                </span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Search - critical action, no animation */}
      <section className="border-b border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-8 md:px-6">
          <SearchWidget timeRange={timeRange} maxBookingWindowDays={maxBookingWindowDays} />
        </div>
      </section>

      {/* Discount banner - only render if there are active offers */}
      {activeOffers.length > 0 && (
        <section className="border-b border-fog bg-bone">
          <div className="mx-auto max-w-[1200px] px-4 py-4 md:px-6">
            <DiscountBanner context="home" />
          </div>
        </section>
      )}

      <TrustBadges freeCancelHours={freeCancelHours} />

      {/* Featured fleet */}
      <section className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
        <FadeIn>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              eyebrow="FEATURED FLEET"
              title={<>Cars chosen for <em className="font-display italic">New Zealand roads</em>.</>}
              underline
            />
            <Link href="/fleet" className="text-sm font-medium text-rust hover:underline">
              View all vehicles &rarr;
            </Link>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        </FadeIn>
      </section>

      {/* Why choose us */}
      <section className="border-y border-fog bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
          <FadeIn>
            <SectionHeading eyebrow="WHY FERNDRIVE" title="Straightforward by design." underline />
            <div className="mt-12 grid gap-10 md:grid-cols-3">
              {whyItems.map((item) => (
                <div key={item.title}>
                  <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-fog bg-bone">
                    {item.icon}
                  </div>
                  <h3 className="mt-4 text-xl text-ink">{item.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-stone">{item.body}</p>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
        <FadeIn>
          <SectionHeading eyebrow="HOW IT WORKS" title="Three steps. That's it." underline />
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              ["01", "Pick your dates and vehicle", "Search by location and dates. Compare total price, not just the daily rate."],
              ["02", "Choose your cover and extras", "Three tiers, from Limited to Simply Better. Add GPS, child seats, or an extra driver."],
              ["03", "Pay online and collect", "You'll receive a booking reference and pickup instructions by email."],
            ].map(([n, t, b]) => (
              <li key={n}>
                <p className="price-mono text-2xl text-rust">{n}</p>
                <h3 className="mt-3 text-xl text-ink">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone">{b}</p>
              </li>
            ))}
          </ol>
        </FadeIn>
      </section>

      {/* Locations */}
      <section className="border-y border-fog bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
          <FadeIn>
            <SectionHeading eyebrow="WHERE WE ARE" title="Auckland and Hamilton." underline />
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {locations.map((l) => (
                <div key={l.id} className="rounded-sm border border-fog bg-bone p-6">
                  <div className="flex items-center gap-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 text-rust" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                    <p className="eyebrow">{l.name.toUpperCase()}</p>
                  </div>
                  <h3 className="mt-2 text-2xl text-ink">{l.name}</h3>
                  <p className="mt-3 text-sm text-stone">{l.address}</p>
                  <p className="mt-1 text-sm text-stone">
                    <a href={`tel:${(l.phone ?? "").replace(/\s/g, "")}`} className="text-ink hover:text-rust">
                      {l.phone}
                    </a>
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-stone">{l.shuttleInfo}</p>
                  <Link
                    href={`/locations/${l.name.toLowerCase()}`}
                    className="mt-5 inline-block text-sm font-medium text-rust hover:underline"
                  >
                    See {l.name} details &rarr;
                  </Link>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Reviews */}
      <section className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
        <FadeIn>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <SectionHeading eyebrow="REVIEWS" title="From people who drove with us." underline />
            {reviewStats.count > 0 && (
              <div className="flex items-center gap-3 rounded-sm border border-fog bg-white px-4 py-2.5">
                <span className="text-rust" aria-hidden="true">★★★★★</span>
                <span className="price-mono font-medium text-ink">{reviewStats.avg.toFixed(1)}</span>
                <span className="text-sm text-stone">
                  from {reviewStats.count} review{reviewStats.count === 1 ? "" : "s"}
                </span>
              </div>
            )}
          </div>

          {reviews.length > 0 ? (
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {reviews.map((r) => (
                <blockquote key={r.id} className="flex flex-col rounded-sm border border-fog bg-white p-6">
                  <p className="text-xs text-rust">
                    {"\u2605".repeat(r.rating)}
                    {"\u2606".repeat(5 - r.rating)}
                  </p>
                  {r.title && <p className="mt-2 text-sm font-medium text-ink">{r.title}</p>}
                  {r.body && <p className="mt-2 flex-1 text-sm leading-relaxed text-stone">{r.body}</p>}
                  <footer className="mt-4 text-xs text-stone">
                    - {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                    {r.vehicle ? ` - ${r.vehicle.make} ${r.vehicle.model}` : ""}
                  </footer>
                  {r.adminResponse && (
                    <div className="mt-3 border-t border-fog pt-2">
                      <p className="text-[10px] uppercase tracking-wide text-stone">FernDrive response</p>
                      <p className="mt-1 text-xs text-stone">{r.adminResponse}</p>
                    </div>
                  )}
                </blockquote>
              ))}
            </div>
          ) : (
            <div className="mt-12 rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
              No reviews yet. Be the first to review a rental!
            </div>
          )}

          <div className="mt-8">
            <Link href="/reviews" className="text-sm font-medium text-rust hover:underline">
              Read all reviews &rarr;
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* Insurance */}
      <section className="border-t border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
          <FadeIn>
            <SectionHeading eyebrow="INSURANCE" title="Three tiers. Pick one." underline />
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {tiers.map((tier) => (
                <div
                  key={tier.id}
                  className={`rounded-sm border p-6 ${tier.popular ? "border-rust bg-white" : "border-fog bg-white"}`}
                >
                  {tier.popular && <p className="eyebrow text-rust">MOST CHOSEN</p>}
                  <h3 className="mt-2 text-xl text-ink">{tier.name}</h3>
                  <p className="price-mono mt-4 text-2xl text-ink">
                    {formatNZD(tier.pricePerDay)}
                    <span className="text-sm text-stone">/day</span>
                  </p>
                  <p className="mt-2 text-xs text-stone">Excess {formatNZD(tier.excess)}</p>
                  <p className="text-xs text-stone">Bond {formatNZD(tier.bond)}</p>
                  <ul className="mt-4 space-y-1 text-sm text-stone">
                    {tier.inclusions.map((i) => <li key={i}>- {i}</li>)}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-8 text-sm text-stone">
              <Link href="/insurance" className="font-medium text-rust hover:underline">
                Compare all tiers in detail &rarr;
              </Link>
            </p>
          </FadeIn>
        </div>
      </section>

      {/* FAQ - native accordion */}
      <section className="border-t border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
          <FadeIn>
            <SectionHeading eyebrow="FAQ" title="Questions we get asked." underline />
            <div className="mt-10 max-w-3xl divide-y divide-fog border-y border-fog">
              {faqs.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-ink [&::-webkit-details-marker]:hidden">
                    <span>{f.q}</span>
                    <span
                      className="text-xl text-rust transition-transform duration-200 group-open:rotate-45"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <dd className="mt-3 max-w-2xl text-sm leading-relaxed text-stone">{f.a}</dd>
                </details>
              ))}
            </div>
            <p className="mt-10 text-sm text-stone">
              <Link href="/faq" className="font-medium text-rust hover:underline">
                See all FAQs &rarr;
              </Link>
            </p>
          </FadeIn>
        </div>
      </section>

      {/* Inquiry CTA */}
      <section className="border-t border-fog bg-bush text-bone dark:bg-white dark:text-ink">
        <div className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
          <FadeIn>
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-bone dark:text-ink">
              CAN&rsquo;T SEE WHAT YOU NEED?
            </p>
            <h2 className="mt-4 max-w-2xl">
              People movers, utes, EVs, long-term - we source on request.
            </h2>
            <p className="mt-4 max-w-xl text-bone/90 dark:text-ink/80">
              Leave your number and we&rsquo;ll call you back within a few hours.
            </p>
            <Link
              href="/inquire"
              className="mt-8 inline-flex items-center gap-2 rounded-sm bg-bone px-6 py-3.5 text-sm font-semibold text-bush transition-opacity duration-200 hover:opacity-90 dark:bg-ink dark:text-bone"
            >
              Make an inquiry
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </FadeIn>
        </div>
      </section>
    </>
  );
}

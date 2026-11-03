import Link from "next/link";
import { Underline } from "@/components/brand/underline";
import { SearchWidget } from "@/components/customer/search-widget";
import { TrustBadges } from "@/components/customer/trust-badges";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { SectionHeading } from "@/components/customer/section-heading";
import { DiscountBanner } from "@/components/customer/discount-banner";
import { getFeaturedVehicles, getLocations, getInsuranceTiers, getApprovedReviews } from "@/lib/data";
import { getSearchTimeRange, getMaxBookingWindowDays } from "@/lib/settings";
import { formatNZD } from "@/lib/format";
import { JsonLd } from "@/components/seo/json-ld";
import { buildHomeJsonLd, buildFaqJsonLd } from "@/lib/seo";
import { FadeIn } from "@/components/motion/fade-in";

const faqs = [
  { q: "How old do I need to be to hire a car?", a: "You must be at least 20 years old and hold a full, current driver licence from New Zealand or an accepted overseas country." },
  { q: "Can I pick up in Auckland and return in Hamilton?", a: "Yes. One-way rentals between Auckland and Hamilton carry a flat $75 fee." },
  { q: "What is your cancellation policy?", a: "Free cancellation up to 48 hours before pickup. 24-48 hours receives a 50% refund. Under 24 hours is non-refundable." },
  { q: "Do you require a bond?", a: "A bond is required at pickup. The amount depends on your insurance tier - zero bond if you choose Simply Better." },
  { q: "Can I add an additional driver?", a: "Yes, for $10 per day. The second driver must be present at pickup with their licence." },
];

export default async function HomePage() {
  const [vehicles, locations, tiers, timeRange, maxBookingWindowDays, reviews] = await Promise.all([
    getFeaturedVehicles(6),
    getLocations(),
    getInsuranceTiers(),
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
    getApprovedReviews(3),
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
          </div>
        </div>
      </section>

      {/* Search - critical action, no animation */}
      <section className="border-b border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-8 md:px-6">
          <SearchWidget timeRange={timeRange} maxBookingWindowDays={maxBookingWindowDays} />
        </div>
      </section>

      {/* Discount banner - state, no animation */}
      <section className="border-b border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-4 md:px-6">
          <DiscountBanner context="home" />
        </div>
      </section>

      <TrustBadges />

      {/* Featured fleet - below fold, animated */}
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
              {[
                ["No hidden fees", "The price you see is the price you pay. GST included, no cleaning charge, no admin fee."],
                ["Two locations, one island", "Pick up in Auckland, drop in Hamilton. Or the reverse. Flat $75 one-way."],
                ["Real people on the phone", "If you can't reach us, it's because we're out checking in a car. We call back."],
              ].map(([title, body]) => (
                <div key={title}>
                  <h3 className="text-xl text-ink">{title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-stone">{body}</p>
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
                <div key={l.id} className="rounded-sm border border-fog p-6">
                  <p className="eyebrow">{l.name.toUpperCase()}</p>
                  <h3 className="mt-2 text-2xl text-ink">{l.name}</h3>
                  <p className="mt-2 text-sm text-stone">{l.address}</p>
                  <p className="mt-1 text-sm text-stone">{l.phone}</p>
                  <p className="mt-4 text-sm text-stone">{l.shuttleInfo}</p>
                  <Link
                    href={`/locations/${l.name.toLowerCase()}`}
                    className="mt-6 inline-block text-sm font-medium text-rust hover:underline"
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
          <SectionHeading eyebrow="REVIEWS" title="From people who drove with us." underline />
          {reviews.length > 0 ? (
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {reviews.map((r) => (
                <blockquote key={r.id} className="rounded-sm border border-fog bg-white p-6">
                  <p className="text-xs text-rust">
                    {"\u2605".repeat(r.rating)}
                    {"\u2606".repeat(5 - r.rating)}
                  </p>
                  {r.title && <p className="mt-2 text-sm font-medium text-ink">{r.title}</p>}
                  {r.body && <p className="mt-2 text-sm leading-relaxed text-stone">{r.body}</p>}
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
                  className={`rounded-sm border p-6 ${tier.popular ? "border-rust" : "border-fog"} bg-white`}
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
              <Link href="/insurance" className="font-medium text-rust hover:underline">Compare all tiers in detail &rarr;</Link>
            </p>
          </FadeIn>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
          <FadeIn>
            <SectionHeading eyebrow="FAQ" title="Questions we get asked." underline />
            <dl className="mt-12 grid gap-6 md:grid-cols-2">
              {faqs.map((f) => (
                <div key={f.q} className="border-t border-fog pt-4">
                  <dt className="text-base font-medium text-ink">{f.q}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-stone">{f.a}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-10 text-sm text-stone">
              <Link href="/faq" className="font-medium text-rust hover:underline">See all FAQs &rarr;</Link>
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
              Leave your number and we&rsquo;ll call you back within one business hour.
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

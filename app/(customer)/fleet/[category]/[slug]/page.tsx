export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VehicleGallery } from "@/components/customer/vehicle-gallery";
import { SpecTable } from "@/components/customer/spec-table";
import { VehicleCard } from "@/components/customer/vehicle-card";
import {
  getVehicleBySlug,
  getSimilarVehicles,
  getInsuranceTiers,
  getExtras,
  getVehicleApprovedReviews,
} from "@/lib/data";
import { formatNZD } from "@/lib/format";
import { getCategoryTagBadge } from "@/lib/category-tags";
import { JsonLd } from "@/components/seo/json-ld";
import { buildVehicleJsonLd } from "@/lib/seo";
import {
  getBusinessInfo,
  getSearchTimeRange,
  getMaxBookingWindowDays,
  getFreeCancellationHours,
  getOneWayFeeCents,
} from "@/lib/settings";
import { prisma } from "@/lib/prisma";
import { VehicleBookingWidget } from "@/components/customer/vehicle-booking-widget";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const v = await getVehicleBySlug(category, slug);
  if (!v) return { title: "Vehicle not found" };

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://rentzi.co.nz";
  const title = `${v.make} ${v.model} ${v.year}`;
  const dailyRateNzd = (v.category.defaultDailyRate / 100).toFixed(0);
  const description =
    v.description ||
    `Hire a ${v.year} ${v.make} ${v.model} from Rentzi. From $${dailyRateNzd} per day. Available in Auckland and Hamilton, New Zealand.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/fleet/${v.category.slug}/${v.slug}`,
    },
    openGraph: {
      title: `${title} - Rentzi`,
      description,
      type: "website",
      images: [`${baseUrl}/api/og/vehicle/${v.category.slug}/${v.slug}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} - Rentzi`,
      description,
      images: [`${baseUrl}/api/og/vehicle/${v.category.slug}/${v.slug}`],
    },
  };
}

export default async function VehiclePage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string; slug: string }>;
  searchParams: Promise<{
    pickupLocation?: string;
    returnLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
    returnDate?: string;
    returnTime?: string;
  }>;
}) {
  const [{ category, slug }, sp] = await Promise.all([params, searchParams]);
  const v = await getVehicleBySlug(category, slug);
  if (!v) notFound();

  const [
    similar,
    tiers,
    extras,
    reviews,
    business,
    timeRange,
    maxBookingWindowDays,
    reviewStats,
    freeCancelHours,
    oneWayFeeCents,
  ] = await Promise.all([
    getSimilarVehicles(v.categoryId, v.id, 3),
    getInsuranceTiers(),
    getExtras(),
    getVehicleApprovedReviews(v.id, 5),
    getBusinessInfo(),
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
    prisma.review
      .aggregate({
        where: { vehicleId: v.id, status: "Approved" },
        _avg: { rating: true },
        _count: { _all: true },
      })
      .then((r) => ({ avg: r._avg.rating ?? 0, count: r._count._all })),
    getFreeCancellationHours(),
    getOneWayFeeCents(),
  ]);

  const jsonLdBlocks = buildVehicleJsonLd(
    {
      make: v.make,
      model: v.model,
      year: v.year,
      slug: v.slug,
      rego: v.rego,
      dailyRate: v.category.defaultDailyRate,
      deposit: v.deposit,
      photos: parseStringArray(v.photos),
      description: v.description,
      seats: v.seats,
      doors: v.doors,
      transmission: v.transmission,
      fuelType: v.fuelType,
      category: { name: v.category.name, slug: v.category.slug },
    },
    reviews.map((r) => ({ rating: r.rating })),
    business.email,
  );

  const inquireHref = `/contact?${new URLSearchParams({
    vehicle: `${v.make} ${v.model} ${v.year}`,
    location: v.location.name,
  }).toString()}`;

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-10 md:px-6 md:py-14">
      {jsonLdBlocks.map((data, i) => (
        <JsonLd key={i} data={data} />
      ))}

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-stone">
        <Link href="/fleet" className="transition-colors hover:text-ink">
          Fleet
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/fleet/${v.category.slug}`} className="transition-colors hover:text-ink">
          {v.category.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-ink">
          {v.make} {v.model}
        </span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left Main Content (7 cols on lg) */}
        <div className="lg:col-span-7">
          <VehicleGallery photos={Array.isArray(v.photos) ? v.photos : v.photos ? [v.photos] : []} alt={`${v.make} ${v.model}`} />

          {/* Vehicle Header & Quick-Spec Strip */}
          <div className="mt-8 border-b border-fog pb-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow">{v.category.name.toUpperCase()}</span>
              <span className="rounded-full border border-fog bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink">
                📍 {v.location.name}
              </span>
              {v.oneWayEligible && (
                <span className="rounded-full bg-bush/10 px-2.5 py-0.5 text-[11px] font-semibold text-bush">
                  One-way eligible
                </span>
              )}
            </div>

            <h1 className="mt-3 text-ink">
              {v.make} {v.model}{" "}
              <span className="font-normal text-stone">{v.year}</span>
            </h1>
          <div data-testid="detail-vehicle-category-tags" className="mt-3 flex flex-col items-start gap-1.5">
            {(() => {
              const catObj = v.category as {
                tag?: string | null;
                categoryTags?: Array<{
                  tag?: {
                    id?: string;
                    key?: string;
                    label: string;
                    bgColor?: string | null;
                    textColor?: string | null;
                    badgeClass?: string | null;
                    active?: boolean;
                  } | null;
                }>;
              };
              const activeTags = (catObj.categoryTags ?? [])
                .map((ct) => ct.tag)
                .filter((t): t is NonNullable<typeof t> => Boolean(t && t.active !== false));
              const fallback = getCategoryTagBadge(catObj.tag);
              const badges = activeTags.length > 0 ? activeTags : fallback ? [fallback] : [];

              return badges.map((t, idx) => {
                const hasCustom = Boolean(t.bgColor && t.textColor);
                return (
                  <span
                    key={(t as { id?: string }).id ?? (t as { key?: string }).key ?? `${t.label}-${idx}`}
                    style={hasCustom ? { backgroundColor: t.bgColor!, color: t.textColor! } : undefined}
                    className={`inline-flex w-fit rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider shadow-2xs ${hasCustom ? "" : (t.badgeClass ?? "")}`}
                  >
                    {t.label}
                  </span>
                );
              });
            })()}
          </div>

            {reviewStats.count > 0 && (
              <p className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                <span className="text-rust" aria-hidden="true">
                  {"\u2605".repeat(Math.min(5, Math.max(0, Math.round(reviewStats.avg))))}
                  {"\u2606".repeat(5 - Math.min(5, Math.max(0, Math.round(reviewStats.avg))))}
                </span>
                <span className="text-stone">
                  <strong className="font-semibold text-ink">
                    {reviewStats.avg.toFixed(1)}
                  </strong>{" "}
                  ({reviewStats.count}{" "}
                  {reviewStats.count === 1 ? "review" : "reviews"})
                </span>
              </p>
            )}

            {/* Quick-Spec Pills */}
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-ink">
              <span className="rounded-full border border-fog bg-white px-3.5 py-1.5 shadow-2xs">
                {v.seats} seats
              </span>
              <span className="rounded-full border border-fog bg-white px-3.5 py-1.5 shadow-2xs">
                {v.doors} doors
              </span>
              <span className="rounded-full border border-fog bg-white px-3.5 py-1.5 shadow-2xs">
                {v.transmission}
              </span>
              <span className="rounded-full border border-fog bg-white px-3.5 py-1.5 shadow-2xs">
                {v.fuelType}
              </span>
            </div>

            {v.description && (
              <p className="mt-5 max-w-2xl leading-relaxed text-stone">
                {v.description}
              </p>
            )}
          </div>

          {/* Specifications Bento */}
          <section className="mt-8">
            <h2 className="text-xl font-semibold text-ink">Specifications</h2>
            <div className="mt-4">
              <SpecTable vehicle={v} />
            </div>
          </section>

          {/* Features Pill Grid */}
          {v.features.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-semibold text-ink">Included features</h2>
              <ul className="mt-4 grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-3">
                {parseStringArray(v.features).map((f) => (
                  <li
                    key={f}
                    className="flex items-center gap-2 rounded-xl border border-fog bg-white px-3.5 py-2.5 text-xs font-medium text-ink shadow-2xs"
                  >
                    <span className="text-bush" aria-hidden="true">
                      ✓
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Insurance Tiers */}
          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-ink">Insurance cover</h2>
                <p className="mt-1.5 max-w-lg text-sm text-stone">
                  {tiers.length > 0
                    ? `Choose one tier at checkout. ${tiers[0].name} is included by default${tiers.find((t) => t.bond === 0) ? `; ${tiers.find((t) => t.bond === 0)!.name} reduces bond to $0` : ""}.`
                    : "Choose your preferred protection tier at checkout."}
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {tiers.map((t) => (
                <div
                  key={t.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 shadow-2xs ${
                    t.popular
                      ? "border-rust bg-white ring-1 ring-rust/20"
                      : "border-fog bg-white"
                  }`}
                >
                  <div>
                    {t.popular ? (
                      <p className="eyebrow text-rust">MOST CHOSEN</p>
                    ) : (
                      <p className="eyebrow text-stone">COVER TIER</p>
                    )}
                    <h3 className="mt-1.5 font-display text-lg font-semibold text-ink">
                      {t.name}
                    </h3>
                    <p className="price-mono mt-3 text-2xl font-semibold text-ink">
                      {formatNZD(t.pricePerDay)}
                      <span className="text-xs font-normal text-stone">/day</span>
                    </p>
                    <div className="mt-3 flex gap-3 border-y border-fog/80 py-2 text-xs text-stone">
                      <span>
                        Excess: <strong className="text-ink">{formatNZD(t.excess)}</strong>
                      </span>
                      <span>
                        Bond: <strong className="text-ink">{formatNZD(t.bond)}</strong>
                      </span>
                    </div>
                    <ul className="mt-3 space-y-1.5 text-xs text-stone">
                      {parseStringArray(t.inclusions).slice(0, 3).map((i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-bush" aria-hidden="true">
                            ✓
                          </span>
                          <span>{i}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Optional Extras */}
          {extras.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-semibold text-ink">Optional extras</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {extras.map((e) => (
                  <li
                    key={e.id}
                    className="flex items-center justify-between rounded-xl border border-fog bg-white px-4 py-3 text-sm shadow-2xs"
                  >
                    <span className="font-medium text-ink">{e.name}</span>
                    <span className="price-mono text-xs font-semibold text-stone">
                      {e.flatPrice
                        ? `${formatNZD(e.flatPrice)} flat`
                        : `${formatNZD(e.pricePerDay ?? 0)}/day`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right Sticky Booking Dock (5 cols on lg) */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-fog bg-white p-6 shadow-md">
            <div className="flex items-baseline justify-between border-b border-fog pb-4">
              <div>
                <p className="eyebrow">DAILY RATE</p>
                <p className="price-mono mt-1 text-3xl font-semibold text-ink">
                  {formatNZD(v.category.defaultDailyRate)}
                  <span className="text-sm font-normal text-stone">/day</span>
                </p>
              </div>
              <span className="rounded-full bg-bone px-3 py-1 text-[11px] font-medium text-stone">
                GST included
              </span>
            </div>

            <div className="mt-5">
              <VehicleBookingWidget
                vehicleId={v.id}
                vehicleLocationName={v.location.name}
                dailyRateCents={v.category.defaultDailyRate}
                oneWayEligible={v.oneWayEligible}
                oneWayFeeCents={oneWayFeeCents}
                timeRange={timeRange}
                maxBookingWindowDays={maxBookingWindowDays}
                initialValues={{
                  returnLocation: sp.returnLocation,
                  pickupDate: sp.pickupDate,
                  pickupTime: sp.pickupTime,
                  returnDate: sp.returnDate,
                  returnTime: sp.returnTime,
                }}
              />
            </div>

            <Link
              href={inquireHref}
              className="mt-3 block w-full rounded-xl border border-fog bg-bone/60 px-4 py-2.5 text-center text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-bone"
            >
              Ask a question about this car
            </Link>

            <ul className="mt-5 space-y-2.5 border-t border-fog pt-4 text-xs text-stone">
              <li className="flex items-start gap-2">
                <span className="font-semibold text-bush" aria-hidden="true">
                  ✓
                </span>
                <span>
                  {freeCancelHours !== null
                    ? `Free cancellation up to ${freeCancelHours}h before pickup`
                    : "Free cancellation available"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-bush" aria-hidden="true">
                  ✓
                </span>
                <span>
                  {v.oneWayEligible
                    ? "One-way transfer between Auckland and Hamilton available"
                    : "Return to pickup branch"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-bush" aria-hidden="true">
                  ✓
                </span>
                <span>Unlimited New Zealand kilometres included</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Verified Customer Reviews */}
      {reviews.length > 0 && (
        <section className="mt-16 border-t border-fog pt-14">
          <p className="eyebrow">VERIFIED REVIEWS</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink">What drivers said.</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <blockquote
                key={r.id}
                className="rounded-2xl border border-fog bg-white p-5 shadow-2xs"
              >
                <p className="text-xs text-rust">
                  {"\u2605".repeat(r.rating)}
                  {"\u2606".repeat(5 - r.rating)}
                </p>
                {r.title && (
                  <p className="mt-2 text-sm font-semibold text-ink">{r.title}</p>
                )}
                {r.body && (
                  <p className="mt-1.5 text-sm leading-relaxed text-stone">{r.body}</p>
                )}
                <footer className="mt-3 text-xs font-medium text-stone">
                  - {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {/* Similar Vehicles */}
      {similar.length > 0 && (
        <section className="mt-16 border-t border-fog pt-14">
          <p className="eyebrow">SIMILAR VEHICLES</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink">
            More in {v.category.name}.
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => (
              <VehicleCard key={s.id} vehicle={s} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

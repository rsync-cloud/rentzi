import Link from "next/link";
import { notFound } from "next/navigation";
import { VehicleGallery } from "@/components/customer/vehicle-gallery";
import { SpecTable } from "@/components/customer/spec-table";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { getVehicleBySlug, getSimilarVehicles, getInsuranceTiers, getExtras, getVehicleApprovedReviews } from "@/lib/data";
import { formatNZD } from "@/lib/format";
import { JsonLd } from "@/components/seo/json-ld";
import { buildVehicleJsonLd } from "@/lib/seo";
import { getBusinessInfo } from "@/lib/settings";
import { getSearchTimeRange, getMaxBookingWindowDays, getFreeCancellationHours } from "@/lib/settings";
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

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://ferndrive.co.nz";
  const title = `${v.make} ${v.model} ${v.year}`;
  const dailyRateNzd = (v.dailyRate / 100).toFixed(0);
  const description =
    v.description ||
    `Hire a ${v.year} ${v.make} ${v.model} from FernDrive. From $${dailyRateNzd} per day. Available in Auckland and Hamilton, New Zealand.`;
  const imageUrl = v.photos.length > 0 ? v.photos[0] : undefined;

  return {
    title,
    description,
    alternates: {
      canonical: `/fleet/${v.category.slug}/${v.slug}`,
    },
    openGraph: {
      title: `${title} - FernDrive`,
      description,
      type: "website",
      images: [`${baseUrl}/api/og/vehicle/${v.category.slug}/${v.slug}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} - FernDrive`,
      description,
      images: [`${baseUrl}/api/og/vehicle/${v.category.slug}/${v.slug}`],
    },
  };
}

export default async function VehiclePage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const v = await getVehicleBySlug(category, slug);
  if (!v) notFound();

  const [similar, tiers, extras, reviews, business, timeRange, maxBookingWindowDays, reviewStats, freeCancelHours] = await Promise.all([
    getSimilarVehicles(v.categoryId, v.id, 3),
    getInsuranceTiers(),
    getExtras(),
    getVehicleApprovedReviews(v.id, 5),
    getBusinessInfo(),
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
    prisma.review.aggregate({
      where: { vehicleId: v.id, status: "Approved" },
      _avg: { rating: true },
      _count: { _all: true },
    }).then((r) => ({ avg: r._avg.rating ?? 0, count: r._count._all })),
    getFreeCancellationHours(),
  ]);

  const jsonLdBlocks = buildVehicleJsonLd(
    {
      make: v.make,
      model: v.model,
      year: v.year,
      slug: v.slug,
      rego: v.rego,
      dailyRate: v.dailyRate,
      deposit: v.deposit,
      photos: v.photos,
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

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      {jsonLdBlocks.map((data, i) => (
        <JsonLd key={i} data={data} />
      ))}
      <nav className="mb-6 text-xs text-stone">
        <Link href="/fleet" className="hover:text-ink">Fleet</Link>
        {" / "}
        <Link href={`/fleet/${v.category.slug}`} className="hover:text-ink">{v.category.name}</Link>
        {" / "}
        <span className="text-ink">{v.make} {v.model}</span>
      </nav>

      <div className="grid gap-10 md:grid-cols-3">
        <div className="md:col-span-2">
          <VehicleGallery photos={v.photos} alt={`${v.make} ${v.model}`} />

          <div className="mt-10">
            <p className="eyebrow">{v.category.name.toUpperCase()} - {v.location.name.toUpperCase()}</p>
            <h1 className="mt-3 text-ink">{v.make} {v.model} <span className="text-stone">{v.year}</span></h1>

            {reviewStats.count > 0 && (
              <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="text-rust" aria-hidden="true">★★★★★</span>
                <span className="text-stone">
                  <strong className="text-ink">{reviewStats.avg.toFixed(1)}</strong> from {reviewStats.count} review{reviewStats.count === 1 ? "" : "s"}
                </span>
              </p>
            )}

            <p className="mt-4 max-w-2xl text-stone">{v.description}</p>
          </div>

          <div className="mt-10">
            <h2 className="text-xl text-ink">Specifications</h2>
            <div className="mt-4"><SpecTable vehicle={v} /></div>
          </div>

          <div className="mt-10">
            <h2 className="text-xl text-ink">Features</h2>
            <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-stone">
              {v.features.map((f) => <li key={f}>- {f}</li>)}
            </ul>
          </div>

          <div className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl text-ink">Insurance cover</h2>
                <p className="mt-2 max-w-lg text-sm text-stone">
                  Choose exactly one tier when you book. Limited is the default; Simply Better removes the bond.
                </p>
              </div>
              <Link href="/insurance" className="text-sm font-medium text-rust hover:underline">
                Compare all tiers &rarr;
              </Link>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {tiers.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-sm border p-5 ${t.popular ? "border-rust bg-white" : "border-fog bg-white"}`}
                >
                  {t.popular && <p className="eyebrow text-rust">MOST CHOSEN</p>}
                  <h3 className="mt-1 font-display text-lg text-ink">{t.name}</h3>
                  <p className="mt-3 price-mono text-xl text-ink">
                    {formatNZD(t.pricePerDay)}<span className="text-xs text-stone">/day</span>
                  </p>
                  <p className="mt-2 text-xs text-stone">Excess {formatNZD(t.excess)}</p>
                  <p className="text-xs text-stone">Bond {formatNZD(t.bond)}</p>
                  <ul className="mt-3 space-y-1 text-xs text-stone">
                    {t.inclusions.slice(0, 3).map((i) => <li key={i}>- {i}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10">
            <h2 className="text-xl text-ink">Optional extras</h2>
            <ul className="mt-4 grid gap-x-10 gap-y-3 text-sm sm:grid-cols-2">
              {extras.map((e) => (
                <li key={e.id} className="flex justify-between border-b border-fog/60 pb-2">
                  <span className="text-ink">{e.name}</span>
                  <span className="price-mono text-stone">
                    {e.flatPrice ? `${formatNZD(e.flatPrice)} flat` : `${formatNZD(e.pricePerDay ?? 0)}/day`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="md:col-span-1">
          <div className="sticky top-24 rounded-sm border border-fog bg-white p-6">
            <p className="eyebrow">FROM</p>
            <p className="price-mono mt-1 text-3xl text-ink">
              {formatNZD(v.dailyRate)}<span className="text-sm text-stone">/day</span>
            </p>
            <p className="mt-1 text-xs text-stone">GST included - {v.location.name}</p>

            <div className="mt-5">
              <VehicleBookingWidget
                vehicleId={v.id}
                vehicleLocationName={v.location.name}
                timeRange={timeRange}
                maxBookingWindowDays={maxBookingWindowDays}
              />
            </div>

            <Link
              href="/inquire"
              className="mt-3 block w-full rounded-sm border border-ink px-4 py-2 text-center text-xs font-medium text-ink transition-colors hover:bg-ink hover:text-bone"
            >
              Ask a question
            </Link>

            <ul className="mt-5 space-y-2 border-t border-fog pt-4 text-xs text-stone">
              <li className="flex items-start gap-2">
                <span className="text-bush" aria-hidden="true">✓</span>
                {freeCancelHours !== null
                  ? `Free cancellation up to ${freeCancelHours}h`
                  : "Free cancellation available"}
              </li>
              <li className="flex items-start gap-2">
                <span className="text-bush" aria-hidden="true">✓</span>
                {v.oneWayEligible ? "One-way between Auckland and Hamilton available" : "Return to same location"}
              </li>
              <li className="flex items-start gap-2">
                <span className="text-bush" aria-hidden="true">✓</span>
                Unlimited kilometres
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {reviews.length > 0 && (
        <section className="mt-16">
          <p className="eyebrow">REVIEWS</p>
          <h2 className="mt-2 text-2xl text-ink">What people said.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <blockquote key={r.id} className="rounded-sm border border-fog bg-white p-4">
                <p className="text-xs text-rust">{"\u2605".repeat(r.rating)}{"\u2606".repeat(5 - r.rating)}</p>
                {r.title && <p className="mt-2 text-sm font-medium text-ink">{r.title}</p>}
                {r.body && <p className="mt-2 text-sm text-stone">{r.body}</p>}
                <footer className="mt-3 text-xs text-stone">
                  - {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {similar.length > 0 && (
        <section className="mt-20">
          <p className="eyebrow">SIMILAR VEHICLES</p>
          <h2 className="mt-2 text-2xl text-ink">Also in {v.category.name}.</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => <VehicleCard key={s.id} vehicle={s} />)}
          </div>
        </section>
      )}
    </div>
  );
}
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

  const [similar, tiers, extras, reviews, business] = await Promise.all([
    getSimilarVehicles(v.categoryId, v.id, 3),
    getInsuranceTiers(),
    getExtras(),
    getVehicleApprovedReviews(v.id, 5),
    getBusinessInfo(),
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
            <h2 className="text-xl text-ink">Insurance tiers</h2>
            <p className="mt-2 text-sm text-stone">Exactly one tier per booking. You will choose at booking step 3.</p>
            <div className="mt-4 overflow-hidden rounded-sm border border-fog">
              <table className="w-full text-left text-sm">
                <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
                  <tr><th className="p-3">Tier</th><th className="p-3">Per day</th><th className="p-3">Excess</th><th className="p-3">Bond</th></tr>
                </thead>
                <tbody>
                  {tiers.map((t) => (
                    <tr key={t.id} className={t.popular ? "bg-bone/50" : ""}>
                      <td className="p-3 font-medium text-ink">
                        {t.name}{t.popular && <span className="ml-2 text-[10px] text-rust">MOST CHOSEN</span>}
                      </td>
                      <td className="p-3 price-mono">{formatNZD(t.pricePerDay)}</td>
                      <td className="p-3 price-mono">{formatNZD(t.excess)}</td>
                      <td className="p-3 price-mono">{formatNZD(t.bond)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-10">
            <h2 className="text-xl text-ink">Optional extras</h2>
            <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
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

            <div className="mt-6 space-y-2">
              <Link href={`/search?vehicleId=${v.id}`} className="block w-full rounded-sm bg-rust px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-rust-dark">
                Check availability
              </Link>
              <Link href="/inquire" className="block w-full rounded-sm border border-ink px-4 py-2.5 text-center text-sm font-medium text-ink hover:bg-ink hover:text-bone">
                Ask a question
              </Link>
            </div>

            <ul className="mt-6 space-y-2 text-xs text-stone">
              <li>- Free cancellation up to 48h</li>
              <li>- {v.oneWayEligible ? "One-way eligible" : "Return to same location"}</li>
              <li>- Unlimited kilometres</li>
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
import { notFound } from "next/navigation";
import Link from "next/link";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { getCategories, getVehicles } from "@/lib/data";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const [categories, vehicles] = await Promise.all([getCategories(), getVehicles()]);
  const cat = categories.find((c) => c.slug === category);
  if (!cat) notFound();

  const matches = vehicles.filter((v) => v.category.slug === category);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <header className="mb-10">
        <p className="eyebrow">CATEGORY</p>
        <h1 className="mt-3 text-ink">{cat.name}</h1>
        <p className="mt-3 max-w-xl text-stone">{cat.description}</p>
      </header>

      {matches.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((v) => <VehicleCard key={v.id} vehicle={v} />)}
        </div>
      ) : (
        <div className="rounded-sm border border-fog bg-white p-8 md:p-12">
          <p className="eyebrow">NO VEHICLES IN THIS CATEGORY RIGHT NOW</p>
          <h2 className="mt-3 max-w-xl text-ink">
            Nothing listed in {cat.name.toLowerCase()} today.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone">
            Our fleet moves quickly — a {cat.name.toLowerCase()} may be available
            for your dates even if it isn't listed. Leave your number and we'll
            check availability, or suggest the closest alternative from our fleet
            or sourcing partners.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/inquire?need=${encodeURIComponent(cat.name)}`}
              className="inline-block rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
            >
              Check availability
            </Link>
            <Link
              href="/fleet"
              className="inline-block rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
            >
              Browse all vehicles
            </Link>
          </div>
        </div>
      )}

      <section className="mt-16 rounded-sm border border-fog bg-bush text-bone p-8 md:p-12">
        <p className="eyebrow text-bone/60">CAN&rsquo;T SEE WHAT YOU NEED?</p>
        <h2 className="mt-3 max-w-2xl text-bone">
          People movers, utes, EVs, long-term — we source on request.
        </h2>
        <p className="mt-4 max-w-xl text-bone/70">
          Leave your number and we&rsquo;ll call you back within one business hour.
        </p>
        <Link
          href="/inquire"
          className="mt-6 inline-block rounded-sm border border-bone px-5 py-2.5 text-sm font-medium text-bone hover:bg-bone hover:text-bush"
        >
          Make an inquiry
        </Link>
      </section>
    </div>
  );
}

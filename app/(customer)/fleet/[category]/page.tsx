import { notFound } from "next/navigation";
import Link from "next/link";
import { VehicleCard } from "@/components/customer/vehicle-card";
import { FleetEmptyState } from "@/components/customer/fleet-empty-state";
import { getCategories, getVehicles } from "@/lib/data";
import { getBusinessInfoCached } from "@/lib/settings";
import { prisma } from "@/lib/prisma";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;

  const [categories, vehicles, businessInfo, locationsWithPhone] = await Promise.all([
    getCategories(),
    getVehicles(),
    getBusinessInfoCached(),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true },
    }),
  ]);

  const cat = categories.find((c) => c.slug === category);
  if (!cat) notFound();

  const matches = vehicles.filter((v) => v.category.slug === category);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <header className="mb-10">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs text-stone">
          <Link href="/fleet" className="transition-colors hover:text-ink">
            Fleet
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-ink">{cat.name}</span>
        </nav>
        <p className="eyebrow">CATEGORY</p>
        <h1 className="mt-2 text-ink">{cat.name}</h1>
        {cat.description && (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone md:text-base">
            {cat.description}
          </p>
        )}
      </header>

      {matches.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((v) => (
            <VehicleCard key={v.id} vehicle={v} />
          ))}
        </div>
      ) : (
        <FleetEmptyState
          businessInfo={{ email: businessInfo.email, phone: businessInfo.phone }}
          locations={locationsWithPhone}
          categoryName={cat.name}
          categorySlug={cat.slug}
        />
      )}

      <section className="mt-16 rounded-3xl border border-fog bg-bush p-8 text-bone shadow-md dark:bg-white dark:text-ink md:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-bone/80 dark:text-ink/70">
          CAN&rsquo;T SEE WHAT YOU NEED?
        </p>
        <h2 className="mt-3 max-w-2xl text-2xl font-semibold md:text-3xl">
          People movers, utes, EVs, long-term - we source on request.
        </h2>
        <p className="mt-3 max-w-xl text-sm text-bone/90 dark:text-ink/80">
          Leave your number and we&rsquo;ll call you back within a few hours.
        </p>
        <Link
          href="/inquire"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-bone px-6 py-3 text-sm font-semibold text-bush transition-opacity hover:opacity-90 dark:bg-ink dark:text-bone"
        >
          <span>Make an inquiry</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </section>
    </div>
  );
}

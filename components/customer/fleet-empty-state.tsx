import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getBusinessInfoCached } from "@/lib/settings";
import { QuickLeadForm } from "./quick-lead-form";

export async function FleetEmptyState({
  categoryName,
  categorySlug,
  locationName,
  transmission,
  seats,
}: {
  categoryName?: string;
  categorySlug?: string;
  locationName?: string;
  transmission?: string;
  seats?: string;
}) {
  const [business, locations] = await Promise.all([
    getBusinessInfoCached(),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true },
    }),
  ]);

  return (
    <div className="rounded-sm border border-fog bg-white p-6 md:p-10">
      <p className="eyebrow">NOTHING MATCHED</p>
      <h2 className="mt-3 max-w-2xl font-display text-2xl font-semibold leading-tight tracking-tight text-ink md:text-3xl">
        No{" "}
        {transmission && (
          <>
            <em className="italic">{transmission}</em>{" "}
          </>
        )}
        {categoryName ? (
          <>
            <em className="italic">{categoryName}</em> vehicles
          </>
        ) : (
          "vehicles"
        )}
        {locationName && (
          <>
            {" "}in <em className="italic">{locationName}</em>
          </>
        )}
        {seats && <> with {seats}+ seats</>}{" "}
        right now.
      </h2>

      <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone">
        Our fleet moves quickly - a vehicle may be available for your dates even
        if it isn&apos;t listed here. Leave your number and we&apos;ll call you
        back within one business hour with the closest match, or an alternative
        from our sourcing partners.
      </p>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <QuickLeadForm
          context={{
            categoryName,
            categorySlug,
            locationName,
            transmission,
            seats,
          }}
        />

        <aside className="md:border-l md:border-fog md:pl-8">
          <p className="eyebrow">OR GET IN TOUCH DIRECTLY</p>
          <ul className="mt-3 space-y-3 text-sm">
            {locations
              .filter((loc) => loc.phone)
              .map((loc) => (
                <li key={loc.id}>
                  <span className="text-stone">Call {loc.name}: </span>
                  <a
                    href={`tel:${loc.phone!.replace(/\s/g, "")}`}
                    className="font-medium text-ink hover:text-rust"
                  >
                    {loc.phone}
                  </a>
                </li>
              ))}
            {business.email && (
              <li>
                <span className="text-stone">Email: </span>
                <a
                  href={`mailto:${business.email}`}
                  className="font-medium text-ink hover:text-rust"
                >
                  {business.email}
                </a>
              </li>
            )}
            <li className="pt-2">
              <Link href="/fleet" className="text-sm font-medium text-rust hover:underline">
                Browse all vehicles
              </Link>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

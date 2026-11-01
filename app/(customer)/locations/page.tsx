import Link from "next/link";
import { getLocations } from "@/lib/data";
import { JsonLd } from "@/components/seo/json-ld";
import { buildLocationsJsonLd } from "@/lib/seo";

export const metadata = { title: "Locations" };

export default async function LocationsPage() {
  const locations = await getLocations();
  const jsonLd = await buildLocationsJsonLd(
    locations.map((l) => ({
      name: l.name,
      address: l.address,
      phone: l.phone,
      hoursJson: l.hoursJson,
    })),
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <JsonLd data={jsonLd} />
      <p className="eyebrow">LOCATIONS</p>
      <h1 className="mt-3 text-ink">Two desks. One island.</h1>
      <p className="mt-3 max-w-xl text-stone">
        Pick up in Auckland or Hamilton. Return to the same desk, or drop in the other for a flat $75 one-way fee.
      </p>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {locations.map((l) => (
          <div key={l.id} className="rounded-sm border border-fog bg-white p-6">
            <h2 className="text-2xl text-ink">{l.name}</h2>
            <p className="mt-2 text-sm text-stone">{l.address}</p>
            <p className="text-sm text-stone">{l.phone}</p>
            <p className="mt-4 text-sm text-stone">{l.shuttleInfo}</p>
            <Link href={`/locations/${l.name.toLowerCase()}`} className="mt-6 inline-block text-sm font-medium text-rust hover:underline">
              Details
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

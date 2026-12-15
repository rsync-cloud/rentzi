export const dynamic = "force-dynamic";
import Link from "next/link";
import { getLocations } from "@/lib/data";
import { getOneWayFeeCents } from "@/lib/settings";
import { getBranchMeta } from "@/lib/location-links";
import { formatNZD } from "@/lib/format";
import { JsonLd } from "@/components/seo/json-ld";
import { buildLocationsJsonLd } from "@/lib/seo";

export const metadata = { title: "Locations" };

export default async function LocationsPage() {
  const [locations, oneWayFeeCents] = await Promise.all([
    getLocations(),
    getOneWayFeeCents(),
  ]);
  const jsonLd = await buildLocationsJsonLd(
    locations.map((l) => ({
      name: l.name,
      address: l.address,
      phone: l.phone,
      hoursJson: l.hoursJson,
    })),
  );

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <JsonLd data={jsonLd} />

      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">BRANCH LOCATIONS</p>
          <h1 className="mt-2 text-ink">Two desks. One island.</h1>
        </div>
        <p className="text-xs font-medium text-stone md:text-right md:text-sm">
          Same-branch returns included &middot; Different return branch:{" "}
          <span className="price-mono font-semibold text-rust">
            {formatNZD(oneWayFeeCents)}
          </span>
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {locations.map((l) => {
          const meta = getBranchMeta(l.name, l.address, l.phone);
          const telHref = meta.phone ? `tel:${meta.phone.replace(/\s+/g, "")}` : null;
          return (
            <article
              key={l.id}
              className="flex flex-col justify-between rounded-2xl border border-fog bg-white p-6 shadow-sm transition-shadow hover:shadow-md sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow text-bush">ACTIVE DESK</span>
                  <Link
                    href={`/fleet?location=${encodeURIComponent(l.name)}`}
                    className="rounded-full bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:bg-bush hover:text-bone"
                  >
                    View {l.name} fleet &rarr;
                  </Link>
                </div>

                <h2 className="mt-3 font-display text-2xl font-semibold text-ink">
                  {l.name}
                </h2>

                {meta.address && (
                  <p className="mt-2.5 text-sm text-stone">
                    {meta.mapUrl ? (
                      <a
                        href={meta.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 font-medium text-ink transition-colors hover:text-rust hover:underline"
                      >
                        <span aria-hidden="true">📍</span>
                        <span>{meta.address}</span>
                      </a>
                    ) : (
                      <span>📍 {meta.address}</span>
                    )}
                  </p>
                )}

                {meta.phone && telHref && (
                  <p className="price-mono mt-2 text-sm">
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1.5 font-semibold text-rust hover:underline"
                    >
                      <span aria-hidden="true">📞</span>
                      <span>{meta.phone}</span>
                    </a>
                  </p>
                )}

                {l.shuttleInfo && (
                  <p className="mt-4 rounded-xl border border-fog/80 bg-bone/60 p-3.5 text-xs leading-relaxed text-stone">
                    {l.shuttleInfo}
                  </p>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-fog pt-4">
                <Link
                  href={`/locations/${l.name.toLowerCase()}`}
                  className="text-sm font-semibold text-rust hover:underline"
                >
                  Hours &amp; branch details &rarr;
                </Link>
                <Link
                  href={`/search?pickupLocation=${encodeURIComponent(l.name)}`}
                  className="rounded-xl bg-bush px-4 py-2 text-xs font-semibold text-bone transition-colors hover:bg-bush/90"
                >
                  Search from {l.name}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

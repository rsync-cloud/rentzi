export const dynamic = "force-dynamic";
import Link from "next/link";
import { getBranchMeta } from "@/lib/location-links";
import { prisma } from "@/lib/prisma";
import { getBusinessInfo } from "@/lib/settings";

export const metadata = { title: "Auckland location" };

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
type DayHours = [string, string];
type LocationHours = Partial<Record<typeof DAY_KEYS[number], DayHours>>;

function formatHours(hours: LocationHours) {
  return DAY_KEYS.map((key, i) => {
    const slot = hours[key];
    return {
      day: DAY_LABELS[i],
      display: slot ? `${slot[0]} - ${slot[1]}` : "Closed",
      isOpen: Boolean(slot),
    };
  });
}

export default async function AucklandPage() {
  const [business, hoursSetting, location] = await Promise.all([
    getBusinessInfo(),
    prisma.setting.findUnique({ where: { key: "businessHours" } }),
    prisma.location.findFirst({ where: { name: "Auckland", active: true } }),
  ]);

  const allHours = (hoursSetting?.valueJson ?? {}) as Record<string, LocationHours>;
  const aucklandHours = allHours["Auckland"] ?? {};
  const hoursList = formatHours(aucklandHours);
  const hasHours = Object.keys(aucklandHours).length > 0;

  const branchMeta = getBranchMeta(
    "auckland",
    location?.address,
    business.phone || location?.phone,
  );
  const address = branchMeta.address;
  const phone = branchMeta.phone;
  const email = business.email || "hello@rentzi.co.nz";
  const telHref = branchMeta.telHref;
  const mapQuery = encodeURIComponent(address);
  const directions =
    branchMeta.mapUrl ||
    `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

  return (
    <article className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/locations"
            className="rounded-full border border-fog bg-white px-3.5 py-1 text-xs font-semibold text-stone transition-colors hover:border-stone hover:text-ink"
          >
            &larr; All locations
          </Link>
          <span className="eyebrow text-bush">AUCKLAND BRANCH</span>
        </div>
        <Link
          href="/search?pickupLocation=Auckland"
          className="rounded-xl bg-bush px-4 py-2 text-xs font-semibold text-bone transition-colors hover:bg-bush/90"
        >
          Search from Auckland &rarr;
        </Link>
      </div>

      <h1 className="mt-4 text-ink">122 Lincoln Road, Henderson.</h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-stone">
        Our Auckland desk is at {address}. Shuttle and pickup arrangements are
        available around your scheduled booking window.
      </p>

      <div className="mt-8 overflow-hidden rounded-2xl border border-fog bg-white shadow-sm">
        <iframe
          title="Rentzi Auckland location map"
          src={`https://maps.google.com/maps?q=${mapQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
          width="100%"
          height="420"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          style={{ border: 0, display: "block" }}
        />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark"
        >
          Get directions &rarr;
        </a>
        <a
          href={telHref}
          className="rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
        >
          Call {phone}
        </a>
        <Link
          href="/fleet?location=Auckland"
          className="rounded-xl border border-fog bg-white px-5 py-2.5 text-sm font-semibold text-stone transition-colors hover:border-stone hover:text-ink"
        >
          Auckland fleet
        </Link>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
          <p className="eyebrow">SCHEDULE</p>
          <h2 className="mt-1.5 text-xl font-semibold text-ink">Opening hours</h2>
          {hasHours ? (
            <ul className="mt-4 divide-y divide-fog/70 text-sm">
              {hoursList.map((h) => (
                <li
                  key={h.day}
                  className="flex items-center justify-between py-2"
                >
                  <span className="font-medium text-ink">{h.day}</span>
                  <span
                    className={`price-mono text-xs ${
                      h.isOpen ? "font-semibold text-bush" : "text-stone"
                    }`}
                  >
                    {h.display}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-stone">
              Call or email us for current opening hours.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
          <p className="eyebrow">DESK DETAILS</p>
          <h2 className="mt-1.5 text-xl font-semibold text-ink">Contact</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <dt className="text-xs text-stone">Phone</dt>
              <dd className="price-mono mt-0.5 font-semibold text-ink">
                <a href={telHref} className="text-rust hover:underline">
                  {phone}
                </a>
              </dd>
            </div>
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <dt className="text-xs text-stone">Email</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                <a href={`mailto:${email}`} className="text-rust hover:underline">
                  {email}
                </a>
              </dd>
            </div>
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <dt className="text-xs text-stone">Address</dt>
              <dd className="mt-0.5 font-medium text-ink">{address}</dd>
            </div>
          </dl>
        </section>
      </div>
    </article>
  );
}

import { prisma } from "@/lib/prisma";
import { getBusinessInfo } from "@/lib/settings";

export const metadata = { title: "Hamilton location" };

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
type DayHours = [string, string];
type LocationHours = Partial<Record<typeof DAY_KEYS[number], DayHours>>;

function formatHours(hours: LocationHours) {
  return DAY_KEYS.map((key, i) => {
    const slot = hours[key];
    return {
      day: DAY_LABELS[i],
      display: slot ? `${slot[0]}-${slot[1]}` : "Closed",
    };
  });
}

export default async function HamiltonPage() {
  const [business, hoursSetting, location] = await Promise.all([
    getBusinessInfo(),
    prisma.setting.findUnique({ where: { key: "businessHours" } }),
    prisma.location.findFirst({ where: { name: "Hamilton", active: true } }),
  ]);

  const allHours = (hoursSetting?.valueJson ?? {}) as Record<string, LocationHours>;
  const hamiltonHours = allHours["Hamilton"] ?? {};
  const hoursList = formatHours(hamiltonHours);
  const hasHours = Object.keys(hamiltonHours).length > 0;

  const address = location?.address ?? "88 Victoria Street, Hamilton Central, Hamilton 3204";
  const phone = business.phone || location?.phone || "07 555 0200";
  const email = business.email || "hello@ferndrive.co.nz";
  const telHref = `tel:${phone.replace(/\s/g, "")}`;
  const mapQuery = encodeURIComponent(address);
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">HAMILTON</p>
      <h1 className="mt-3 text-ink">Victoria Street, Central.</h1>
      <p className="mt-4 max-w-2xl text-stone">
        Our Hamilton desk is at {address}, in the heart of the central city.
        Complimentary drop-off to the Hamilton Transport Centre on request.
      </p>

      <div className="mt-10 overflow-hidden rounded-sm border border-fog">
        <iframe
          title="FernDrive Hamilton location map"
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
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
        >
          Get directions &rarr;
        </a>
        <a
          href={telHref}
          className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
        >
          Call {phone}
        </a>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="text-xl text-ink">Opening hours</h2>
          {hasHours ? (
            <ul className="mt-3 space-y-1 text-sm text-stone">
              {hoursList.map((h) => (
                <li key={h.day}>
                  {h.day}: {h.display}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-stone">
              Call or email us for current opening hours.
            </p>
          )}
        </div>
        <div>
          <h2 className="text-xl text-ink">Contact</h2>
          <ul className="mt-3 space-y-1 text-sm text-stone">
            <li>Phone: {phone}</li>
            <li>Email: {email}</li>
            <li>Address: {address}</li>
          </ul>
        </div>
      </div>
    </article>
  );
}

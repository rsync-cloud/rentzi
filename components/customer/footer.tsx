import Link from "next/link";
import { FernMark } from "@/components/brand/fern-mark";
import { getBusinessInfoCached } from "@/lib/settings";
import { getLocations } from "@/lib/data";
import { DEFAULT_PHONE, getBranchMeta } from "@/lib/location-links";
import { FunModeToggle } from "@/components/fun/fun-mode-toggle";

const columns = [
  {
    title: "Rent",
    links: [
      { href: "/fleet", label: "Fleet" },
      { href: "/search", label: "Search" },
      { href: "/quote", label: "Instant quote" },
      { href: "/inquire", label: "Vehicle inquiry" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/reviews", label: "Reviews" },
      { href: "/locations", label: "Locations" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal & Cover",
    links: [
      { href: "/insurance", label: "Insurance tiers" },
      { href: "/cancellation-policy", label: "Cancellation policy" },
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
];

export async function Footer() {
  const [business, locations] = await Promise.all([
    getBusinessInfoCached(),
    getLocations(),
  ]);
  const year = new Date().getFullYear();
  const displayName = business.name || "FernDrive Limited NZ";
  const gstLine = business.gstNumber ? ` NZ GST ${business.gstNumber}.` : "";
  const phone = business.phone || DEFAULT_PHONE;
  const telHref = `tel:${phone.replace(/\s+/g, "")}`;

  return (
    <footer className="mt-24 border-t border-fog bg-bush text-bone dark:bg-white dark:text-ink">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 md:grid-cols-12 md:px-6">
        <div className="md:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-bone/15 dark:bg-bush/10">
                <FernMark className="h-5 w-5 text-bone dark:text-bush" />
              </span>
              <span className="font-display text-lg font-semibold tracking-tight">
                {displayName}
              </span>
            </Link>

            <a
              href={telHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-bone/20 bg-bone/10 px-3 py-1 text-xs font-semibold text-bone transition-colors hover:bg-bone/15 dark:border-ink/20 dark:bg-bone dark:text-ink"
            >
              <span aria-hidden="true">📞</span>
              <span>{phone}</span>
            </a>
          </div>

          {locations.length > 0 && (
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {locations.map((loc) => {
                const meta = getBranchMeta(loc.name, loc.address, loc.phone);
                const cardClass =
                  "block rounded-xl border border-bone/15 bg-bone/5 p-3 text-xs transition-colors hover:border-bone/35 hover:bg-bone/10 dark:border-ink/15 dark:bg-bone/60 dark:hover:border-ink/30";
                if (meta.address && meta.mapUrl) {
                  return (
                    <a
                      key={loc.id}
                      href={meta.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cardClass}
                    >
                      <p className="font-semibold text-bone dark:text-ink">{loc.name}</p>
                      <p className="mt-1 flex items-start gap-1.5 text-bone/85 dark:text-ink/75">
                        <span aria-hidden="true">📍</span>
                        <span>{meta.address}</span>
                      </p>
                    </a>
                  );
                }
                return (
                  <div key={loc.id} className={cardClass}>
                    <p className="font-semibold text-bone dark:text-ink">{loc.name}</p>
                    {meta.address && (
                      <p className="mt-1 flex items-start gap-1.5 text-bone/85 dark:text-ink/75">
                        <span aria-hidden="true">📍</span>
                        <span>{meta.address}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7 md:pl-8">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-bone underline decoration-bone/45 underline-offset-4 dark:text-ink dark:decoration-ink/40">
                {col.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-bone/90 transition-colors hover:text-white hover:underline dark:text-ink/85 dark:hover:text-rust"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-bone/15 dark:border-ink/15">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-6 text-xs text-bone/85 dark:text-ink/80 md:flex-row md:items-center md:justify-between md:px-6">
          <p>
            &copy; {year} {displayName}.{gstLine}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <p>Prices in NZD, GST inclusive.</p>
            <FunModeToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}

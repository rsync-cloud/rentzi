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
  const displayName = business.name || "Rentzi Limited NZ";
  const gstLine = business.gstNumber ? ` NZ GST ${business.gstNumber}.` : "";
  const phone = business.phone || DEFAULT_PHONE;
  const telHref = `tel:${phone.replace(/\s+/g, "")}`;

  return (
    <footer className="neu-footer-surface relative z-20">
      <div className="mx-auto grid max-w-[1520px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-12">
        <div className="lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="group inline-flex items-center gap-2.5">
              <span className="neu-chrome-pill flex h-10 w-10 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105">
                <FernMark className="h-5 w-5 text-[#0B3048] dark:text-[#B9F12F]" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-[#0B3048] dark:text-[#F2F0EA]">
                {displayName}
              </span>
            </Link>

            <a
              href={telHref}
              className="neu-chrome-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold hover:text-[#008B8B] dark:hover:text-[#B9F12F]"
            >
              <span aria-hidden="true">📞</span>
              <span>{phone}</span>
            </a>
          </div>

          {locations.length > 0 && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {locations.map((loc) => {
                const meta = getBranchMeta(loc.name, loc.address, loc.phone);
                const cardClass = "neu-footer-card block rounded-2xl p-4 text-xs";
                if (meta.address && meta.mapUrl) {
                  return (
                    <a
                      key={loc.id}
                      href={meta.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cardClass}
                    >
                      <p className="font-bold text-[#0B3048] dark:text-[#F2F0EA]">{loc.name}</p>
                      <p className="mt-1.5 flex items-start gap-1.5 text-stone dark:text-slate-300">
                        <span aria-hidden="true">📍</span>
                        <span>{meta.address}</span>
                      </p>
                    </a>
                  );
                }
                return (
                  <div key={loc.id} className={cardClass}>
                    <p className="font-bold text-[#0B3048] dark:text-[#F2F0EA]">{loc.name}</p>
                    {meta.address && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-stone dark:text-slate-300">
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

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:pl-8">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#008B8B] dark:text-[#B9F12F]">
                {col.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm font-medium text-[#2A475C] transition-colors hover:text-[#0B3048] hover:underline dark:text-slate-300 dark:hover:text-[#B9F12F]"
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

      <div className="neu-footer-well">
        <div className="mx-auto flex max-w-[1520px] flex-col gap-3 px-4 py-6 text-xs font-medium text-stone dark:text-slate-400 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-12">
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

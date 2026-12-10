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
    <footer className="relative z-20 border-t border-white/10 bg-[#0F1217] text-[#F3F6FA]">
      <div className="mx-auto grid max-w-[1520px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-12">
        <div className="lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#46D60C]/15 ring-1 ring-[#46D60C]/40">
                <FernMark className="h-5 w-5 text-[#46D60C]" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                {displayName}
              </span>
            </Link>

            <a
              href={telHref}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#46D60C]/35 bg-[#46D60C]/10 px-3.5 text-xs font-bold text-[#46D60C] transition-colors hover:bg-[#46D60C] hover:text-[#0F1217]"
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
                  "block rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 text-xs transition-colors hover:border-[#46D60C]/50 hover:bg-white/[0.08]";
                if (meta.address && meta.mapUrl) {
                  return (
                    <a
                      key={loc.id}
                      href={meta.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cardClass}
                    >
                      <p className="font-bold text-white">{loc.name}</p>
                      <p className="mt-1 flex items-start gap-1.5 text-slate-300">
                        <span aria-hidden="true">📍</span>
                        <span>{meta.address}</span>
                      </p>
                    </a>
                  );
                }
                return (
                  <div key={loc.id} className={cardClass}>
                    <p className="font-bold text-white">{loc.name}</p>
                    {meta.address && (
                      <p className="mt-1 flex items-start gap-1.5 text-slate-300">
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
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#46D60C]">
                {col.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-slate-300 transition-colors hover:text-[#46D60C]"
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

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1520px] flex-col gap-3 px-4 py-6 text-xs text-slate-400 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-12">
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

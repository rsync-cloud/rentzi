import Link from "next/link";
import { FernMark } from "@/components/brand/fern-mark";
import { getBusinessInfoCached } from "@/lib/settings";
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
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
      { href: "/cancellation-policy", label: "Cancellation policy" },
      { href: "/insurance", label: "Insurance" },
    ],
  },
];

export async function Footer() {
  const business = await getBusinessInfoCached();
  const year = new Date().getFullYear();
  const displayName = business.name || "FernDrive";
  const gstLine = business.gstNumber ? ` NZ GST ${business.gstNumber}.` : "";

  return (
    <footer className="mt-24 border-t border-fog bg-bush text-bone dark:bg-white dark:text-ink">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-16 md:grid-cols-4 md:px-6">
        <div className="md:col-span-1">
          <div className="flex items-center gap-2">
            <FernMark className="h-7 w-7 text-bone dark:text-ink" />
            <span className="font-display text-xl font-semibold">FernDrive</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-bone/80 dark:text-ink/70">
            New Zealand car rental. Auckland and Hamilton. NZ owned, no hidden fees.
          </p>
        </div>

        {columns.map((col) => (
          <div key={col.title}>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-bone dark:text-ink">{col.title}</p>
            <ul className="mt-4 space-y-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-bone/90 transition-colors hover:text-rust dark:text-ink/85 dark:hover:text-rust"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-bone/15 dark:border-ink/15">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-6 text-xs text-bone/90 dark:text-ink/85 md:flex-row md:items-center md:justify-between md:px-6">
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
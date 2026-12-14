import Link from "next/link";

const QUICK_DESTINATIONS = [
  {
    href: "/fleet",
    tag: "Vehicles",
    title: "Browse the Fleet",
    description: "Explore sedans, SUVs, hybrids, and people movers ready in Auckland & Hamilton.",
  },
  {
    href: "/search",
    tag: "Live Rates",
    title: "Check Availability",
    description: "Filter real-time dates, pickup hubs, and transparent NZD daily pricing.",
  },
  {
    href: "/quote",
    tag: "Instant Estimate",
    title: "Get an Instant Quote",
    description: "Calculate multi-day rates, cover tiers, and extras in under 60 seconds.",
  },
  {
    href: "/locations",
    tag: "Branches",
    title: "Auckland & Hamilton Hubs",
    description: "View branch hours, airport pickup instructions, and local contact details.",
  },
];

export function NotFoundContent() {
  return (
    <section className="mx-auto max-w-[1520px] px-4 py-14 sm:px-6 md:py-20 lg:px-12">
      <div className="mx-auto max-w-4xl">
        <div className="overflow-hidden rounded-3xl border border-[#0B3048]/15 bg-[#0B3048] p-8 text-[#F2F0EA] shadow-2xl sm:p-12 dark:border-[#B9F12F]/25">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B9F12F]/45 bg-[#071E2E] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B9F12F]" aria-hidden="true" />
              <span>Error 404 · Off The Map</span>
            </div>
            <span className="price-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
              Route Not Found
            </span>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#F2F0EA] sm:text-5xl">
                This road doesn&apos;t lead anywhere.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
                The page you requested may have moved, been retired, or had a typo in the address.
                Pick a destination below to get back on track.
              </p>
            </div>
            <div className="lg:col-span-4 lg:text-right">
              <span className="price-mono select-none text-6xl font-black tracking-tighter text-[#B9F12F]/25 sm:text-7xl">
                404
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-[44px] items-center justify-center gap-2 rounded-xl bg-[#B9F12F] px-6 text-xs font-extrabold text-[#0B3048] shadow-[0_8px_24px_-4px_rgba(185,241,47,0.5)] transition-all hover:bg-[#C7F64B]"
            >
              <span>Back to Home</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
            <Link
              href="/fleet"
              className="inline-flex h-[44px] items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 text-xs font-bold text-[#F2F0EA] transition-all hover:border-[#B9F12F] hover:bg-white/15 hover:text-[#B9F12F]"
            >
              Browse Fleet
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-[44px] items-center justify-center rounded-xl border border-white/25 bg-[#071E2E]/80 px-5 text-xs font-semibold text-[#F2F0EA] transition-all hover:border-[#B9F12F] hover:bg-[#071E2E] hover:text-[#B9F12F]"
            >
              Contact Support
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {QUICK_DESTINATIONS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-2xl border border-[#0B3048]/15 bg-[#F5F7FA] p-5 shadow-[6px_6px_14px_rgba(160,174,196,0.35),-5px_-5px_12px_rgba(255,255,255,0.9)] transition-all hover:-translate-y-0.5 hover:border-[#008B8B] hover:bg-[#0B3048] dark:border-white/10 dark:bg-[#0D324B] dark:shadow-none dark:hover:border-[#B9F12F] dark:hover:bg-[#113D5B]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow transition-colors group-hover:text-[#B9F12F]">{item.tag}</span>
                <span
                  aria-hidden="true"
                  className="text-sm font-bold text-stone transition-all group-hover:translate-x-1 group-hover:text-[#B9F12F]"
                >
                  &rarr;
                </span>
              </div>
              <h2 className="mt-2 font-display text-lg font-bold text-ink transition-colors group-hover:text-[#F2F0EA]">
                {item.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-stone transition-colors group-hover:text-slate-200">
                {item.description}
              </p>
            </Link>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fog bg-bone px-5 py-4 text-xs text-stone">
          <span>Looking for rental policies, FAQs, or existing booking help?</span>
          <div className="flex flex-wrap items-center gap-4 font-semibold text-ink">
            <Link href="/faq" className="hover:text-rust">
              FAQ
            </Link>
            <Link href="/cancellation-policy" className="hover:text-rust">
              Cancellation Policy
            </Link>
            <Link href="/reviews" className="hover:text-rust">
              Customer Reviews
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

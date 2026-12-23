export const dynamic = "force-dynamic";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getCatalogCategories, getLocations } from "@/lib/data";
import { getMaxBookingWindowDays, getSearchTimeRange } from "@/lib/settings";
import { SearchWidget } from "@/components/customer/search-widget";
import { CategoryGalleryLightbox } from "@/components/customer/category-gallery-lightbox";
import { formatNZD } from "@/lib/format";

const ONE_WAY_TOOLTIP = "Pick up at one branch and drop off at a different Rentzi branch.";

type SP = {
  pickupLocation?: string;
  returnLocation?: string;
  pickupDate?: string;
  pickupTime?: string;
  returnDate?: string;
  returnTime?: string;
};

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<SP>;
}) {
  const { category } = await params;
  const sp = await searchParams;

  const [categories, _locations, timeRange, maxBookingWindowDays] = await Promise.all([
    getCatalogCategories(),
    getLocations(),
    getSearchTimeRange(),
    getMaxBookingWindowDays(),
  ]);

  const cat = categories.find((c) => c.slug === category);
  if (!cat) notFound();

  const galleryImages = Array.from(
    new Set(
      [
        ...(cat.images ?? []),
        ...(cat.samplePhoto ? [cat.samplePhoto] : []),
      ].filter((u): u is string => Boolean(u)),
    ),
  );

  const bookParams = new URLSearchParams({ categoryId: cat.id });
  if (sp.pickupLocation) bookParams.set("pickupLocationName", sp.pickupLocation);
  if (sp.returnLocation) bookParams.set("returnLocationName", sp.returnLocation);
  if (sp.pickupDate) bookParams.set("pickupDate", sp.pickupDate);
  if (sp.pickupTime) bookParams.set("pickupTime", sp.pickupTime);
  if (sp.returnDate) bookParams.set("returnDate", sp.returnDate);
  if (sp.returnTime) bookParams.set("returnTime", sp.returnTime);
  const bookHref = `/booking/new?${bookParams.toString()}`;

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="mb-10">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-1.5 text-xs text-stone"
        >
          <Link href="/fleet" className="transition-colors hover:text-ink">
            Fleet
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-ink">{cat.name}</span>
        </nav>

        <div className="relative overflow-hidden rounded-3xl border border-white/70 bg-gradient-to-br from-white via-white to-bone/80 p-6 shadow-md backdrop-blur-xl md:p-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7">
              <CategoryGalleryLightbox
                images={galleryImages}
                alt={cat.name}
                fallbackLabel={cat.vehicleType}
              />
            </div>

            <div className="flex h-full flex-col justify-between lg:col-span-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#0B3048] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B9F12F]">
                    {cat.vehicleType}
                  </span>
                  <span className="rounded-full border border-fog bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-stone">
                    *Or Similar Vehicle
                  </span>
                </div>

                <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink md:text-4xl">
                  {cat.name}
                </h1>
          <div data-testid="detail-category-tags" className="mt-3 flex flex-wrap items-center gap-1.5">
                  {((cat as { tags?: Array<{ id?: string; key?: string; label: string; bgColor?: string | null; textColor?: string | null; badgeClass?: string | null }> }).tags ?? []).map((t, idx) => {
                    const hasCustom = Boolean(t.bgColor && t.textColor);
                    return (
                      <span
                        key={t.id ?? t.key ?? `${t.label}-${idx}`}
                        style={hasCustom ? { backgroundColor: t.bgColor!, color: t.textColor! } : undefined}
                        className={`inline-flex w-fit rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider shadow-2xs ${hasCustom ? "" : (t.badgeClass ?? "")}`}
                      >
                        {t.label}
                      </span>
                    );
                  })}
                </div>

                {cat.description && (
                  <p className="mt-3 text-sm leading-relaxed text-stone">
                    {cat.description}
                  </p>
                )}

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 rounded-2xl border border-fog/80 bg-white/80 p-3.5 shadow-2xs backdrop-blur-md">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rust/10 text-rust">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                        Capacity
                      </p>
                      <p className="text-sm font-semibold text-ink">{cat.seats} seats</p>
                    </div>
                  </div>
                  {cat.fuelAverage && cat.fuelAverage.trim() ? (
                    <div
                      data-testid="detail-fuel-average"
                      title={`Fuel average: ${cat.fuelAverage.trim()}`}
                      aria-label={`Fuel average: ${cat.fuelAverage.trim()}`}
                      className="flex items-center gap-3 rounded-2xl border border-fog/80 bg-white/80 p-3.5 shadow-2xs backdrop-blur-md"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                        </svg>
                      </span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                          Fuel Avg
                        </p>
                        <p className="text-sm font-semibold text-ink">{cat.fuelAverage.trim()}</p>
                      </div>
                    </div>
                  ) : null}

                  {cat.fiveStarSafety ? (
                    <div
                      data-testid="detail-safety-rating"
                      className="flex items-center gap-3 rounded-2xl border border-fog/80 bg-white/80 p-3.5 shadow-2xs backdrop-blur-md"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
                        </svg>
                      </span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                          Safety Rating
                        </p>
                        <p className="text-sm font-semibold text-ink">5-Star</p>
                      </div>
                    </div>
                  ) : null}


                  <div className="flex items-center gap-3 rounded-2xl border border-fog/80 bg-white/80 p-3.5 shadow-2xs backdrop-blur-md">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bush/10 text-bush">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                        <circle cx="6" cy="6" r="2" />
                        <circle cx="12" cy="6" r="2" />
                        <circle cx="18" cy="6" r="2" />
                        <circle cx="6" cy="18" r="2" />
                        <circle cx="12" cy="18" r="2" />
                        <path strokeLinecap="round" d="M6 8v8M12 8v8M18 8v4H6" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                        Gearbox
                      </p>
                      <p className="text-sm font-semibold text-ink">{cat.transmission}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl border border-fog/80 bg-white/80 p-3.5 shadow-2xs backdrop-blur-md">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-stone">
                        Powertrain
                      </p>
                      <p className="text-sm font-semibold text-ink">{cat.fuelType}</p>
                    </div>
                  </div>

                  <div
                    title={ONE_WAY_TOOLTIP}
                    className="group relative flex cursor-help items-center gap-3 rounded-2xl border border-fog/80 bg-white/80 p-3.5 shadow-2xs backdrop-blur-md"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-700">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                      </svg>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-stone">
                        <span>One-way</span>
                        <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-fog bg-bone text-[9px] font-bold text-ink">
                          ?
                        </span>
                      </p>
                      <p className="truncate text-sm font-semibold text-ink">
                        {cat.oneWayEligible ? "One-way eligible" : "Same-branch return"}
                      </p>
                    </div>
                    <span className="pointer-events-none absolute bottom-full right-0 z-30 mb-2 hidden w-60 rounded-xl border border-fog bg-ink px-3 py-2 text-[11px] font-normal leading-snug text-white shadow-lg group-hover:block">
                      {ONE_WAY_TOOLTIP}
                    </span>
                  </div>
                </div>

                {cat.branchNames.length > 0 && (
                  <p className="mt-4 text-xs text-stone">
                    Available from: <strong className="text-ink">{cat.branchNames.join(", ")}</strong>
                  </p>
                )}
              </div>

              <div className="mt-6 rounded-2xl border border-fog/80 bg-white/90 p-4 shadow-2xs backdrop-blur-md">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs text-stone">Daily rate (GST incl.)</p>
                    <p className="price-mono text-2xl font-semibold text-ink">
                      {formatNZD(cat.defaultDailyRate)}
                      <span className="text-xs font-normal text-stone">/day</span>
                    </p>
                  </div>
                  <Link
                    href="/fleet"
                    className="text-xs font-semibold text-stone hover:text-ink hover:underline"
                  >
                    &larr; All fleet
                  </Link>
                </div>

                <Link
                  href={bookHref}
                  className="mt-4 block w-full rounded-full bg-[#0B3048] px-5 py-3 text-center text-sm font-bold text-[#B9F12F] shadow-sm transition-colors hover:bg-[#072234] dark:bg-[#B9F12F] dark:text-[#0B3048] dark:hover:bg-[#C7F64B]"
                >
                  Book Now
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="mb-12">
        <p className="eyebrow mb-3">CUSTOMIZE DATES &amp; BRANCH</p>
        <SearchWidget
          elevated
          timeRange={timeRange}
          maxBookingWindowDays={maxBookingWindowDays}
          initialValues={{
            pickupLocation: sp.pickupLocation,
            returnLocation: sp.returnLocation,
            pickupDate: sp.pickupDate,
            pickupTime: sp.pickupTime,
            returnDate: sp.returnDate,
            returnTime: sp.returnTime,
          }}
        />
      </section>

      <section className="rounded-3xl border border-fog bg-bush p-8 text-bone shadow-md md:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-bone/80">
          CAN&rsquo;T SEE WHAT YOU NEED?
        </p>
        <h2 className="mt-3 max-w-2xl text-2xl font-semibold md:text-3xl">
          People movers, utes, EVs, long-term - we source on request.
        </h2>
        <p className="mt-3 max-w-xl text-sm text-bone/90">
          Leave your number and we&rsquo;ll call you back within a few hours.
        </p>
        <Link
          href="/contact"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#B9F12F] px-6 py-3 text-sm font-bold text-[#0B3048] transition-colors hover:bg-[#C7F64B]"
        >
          <span>Contact our team</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </section>
    </div>
  );
}

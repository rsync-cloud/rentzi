import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { getCalendarData, CALENDAR_DEFAULT_STATUSES, type CalendarStatus } from "@/lib/admin/calendar-data";
import { nzTodayString } from "@/lib/admin/nz-range";
import { CalendarGrid } from "@/components/admin/calendar-grid";
import { FilterDropdown } from "@/components/admin/filter-dropdown";

export const metadata = { title: "Calendar" };

const ALL_STATUSES: readonly CalendarStatus[] = CALENDAR_DEFAULT_STATUSES;

function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{
    start?: string;
    days?: string;
    location?: string;
    category?: string;
    statuses?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const days = [7, 14, 30].includes(Number(sp.days)) ? Number(sp.days) : 14;
  const startIso = sp.start && /^\d{4}-\d{2}-\d{2}$/.test(sp.start) ? sp.start : nzTodayString();
  const rangeEndIso = addDaysIso(startIso, days - 1);

  // Parse status filter - only allow known statuses; default to all defaults.
  const requested = sp.statuses
    ? sp.statuses.split(",").filter((s): s is CalendarStatus => (ALL_STATUSES as readonly string[]).includes(s))
    : [];
  const selectedStatuses: CalendarStatus[] = requested.length > 0 ? requested : [...ALL_STATUSES];

  const [locations, categories] = await Promise.all([
    prisma.location.findMany({ orderBy: { name: "asc" } }),
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
  ]);

  const data = await getCalendarData({
    rangeStartIso: startIso,
    rangeEndIso,
    statuses: selectedStatuses,
    ...(sp.location ? { locationId: locations.find((l) => l.name === sp.location)?.id } : {}),
    ...(sp.category ? { categoryId: categories.find((c) => c.slug === sp.category)?.id } : {}),
  });

  const prevStart = addDaysIso(startIso, -days);
  const nextStart = addDaysIso(startIso, days);

  function makeHref(overrides: Record<string, string | undefined>): string {
    const params = new URLSearchParams();
    const merged = {
      start: startIso,
      days: String(days),
      location: sp.location,
      category: sp.category,
      statuses: sp.statuses,
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v);
    }
    return `/admin/calendar?${params.toString()}`;
  }

  function toggleStatus(s: CalendarStatus): string | undefined {
    const set = new Set(selectedStatuses);
    if (set.has(s)) set.delete(s);
    else set.add(s);
    const next = Array.from(set);
    // If all are selected or none, drop the param to mean "default"
    if (next.length === 0 || next.length === ALL_STATUSES.length) return undefined;
    return next.join(",");
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">RESERVATION SHEET</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Calendar</h1>
          <p className="mt-1 text-sm text-stone">
            {startIso} to {rangeEndIso} - {data.vehicles.length} vehicles - {data.bookings.length} bookings
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={makeHref({ start: prevStart })} className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone">
            Prev
          </Link>
          <Link href={makeHref({ start: nzTodayString() })} className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone">
            Today
          </Link>
          <Link href={makeHref({ start: nextStart })} className="rounded-sm border border-ink px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-bone">
            Next
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-sm border border-fog bg-white p-3">
        <div className="flex gap-1">
          {[7, 14, 30].map((d) => (
            <Link
              key={d}
              href={makeHref({ days: String(d) })}
              className={`inline-flex items-center justify-center rounded-sm border px-3 py-1.5 text-xs leading-none ${
                days === d ? "border-rust bg-rust text-white" : "border-fog text-stone hover:border-stone"
              }`}
            >
              {d}d
            </Link>
          ))}
        </div>

        <FilterDropdown label="Location" value={sp.location ?? "All"} width="w-48">
          <Link
            href={makeHref({ location: undefined })}
            className="flex items-center justify-between rounded-sm px-2 py-1.5 text-xs text-ink hover:bg-bone"
          >
            <span>All locations</span>
            {!sp.location && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="h-3 w-3 text-bush" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            )}
          </Link>
          {locations.map((l) => (
            <Link
              key={l.id}
              href={makeHref({ location: l.name })}
              className="flex items-center justify-between rounded-sm px-2 py-1.5 text-xs text-ink hover:bg-bone"
            >
              <span>{l.name}</span>
              {sp.location === l.name && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="h-3 w-3 text-bush" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              )}
            </Link>
          ))}
        </FilterDropdown>

        <FilterDropdown label="Category" value={categories.find((c) => c.slug === sp.category)?.name ?? "All"} width="w-56">
          <Link
            href={makeHref({ category: undefined })}
            className="flex items-center justify-between rounded-sm px-2 py-1.5 text-xs text-ink hover:bg-bone"
          >
            <span>All categories</span>
            {!sp.category && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="h-3 w-3 text-bush" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            )}
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={makeHref({ category: c.slug })}
              className="flex items-center justify-between rounded-sm px-2 py-1.5 text-xs text-ink hover:bg-bone"
            >
              <span>{c.name}</span>
              {sp.category === c.slug && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="h-3 w-3 text-bush" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              )}
            </Link>
          ))}
        </FilterDropdown>

        <FilterDropdown
          label="Status"
          value={
            selectedStatuses.length === ALL_STATUSES.length
              ? `All (${ALL_STATUSES.length})`
              : selectedStatuses.length === 0
              ? "None"
              : selectedStatuses.join(", ")
          }
          width="w-56"
        >
          {ALL_STATUSES.map((s) => {
            const selected = selectedStatuses.includes(s);
            return (
              <Link
                key={s}
                href={makeHref({ statuses: toggleStatus(s) })}
                className="flex items-center justify-between rounded-sm px-2 py-1.5 text-xs text-ink hover:bg-bone"
              >
                <span>{s}</span>
                <span
                  className={`ml-2 flex h-4 w-4 items-center justify-center rounded-sm border ${
                    selected ? "border-bush bg-bush text-bone" : "border-fog bg-white"
                  }`}
                  aria-hidden="true"
                >
                  {selected && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="h-3 w-3">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                  )}
                </span>
              </Link>
            );
          })}
          <div className="mt-1 space-y-0.5 border-t border-fog pt-1">
            <Link
              href={makeHref({ statuses: undefined })}
              className="block rounded-sm px-2 py-1.5 text-xs font-medium text-rust hover:bg-bone"
            >
              Select all
            </Link>
            <Link
              href={makeHref({ statuses: "Confirmed" })}
              className="block rounded-sm px-2 py-1.5 text-xs font-medium text-stone hover:bg-bone hover:text-ink"
            >
              Only Confirmed
            </Link>
            <Link
              href={makeHref({ statuses: "Reserved" })}
              className="block rounded-sm px-2 py-1.5 text-xs font-medium text-stone hover:bg-bone hover:text-ink"
            >
              Only Reserved
            </Link>
          </div>
        </FilterDropdown>
      </div>

      <CalendarGrid
        vehicles={data.vehicles}
        bookings={data.bookings}
        blocks={data.blocks}
        range={{ startIso, days }}
        canWrite={auth.role !== "read_only"}
      />
    </div>
  );
}

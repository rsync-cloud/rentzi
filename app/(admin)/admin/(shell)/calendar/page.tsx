import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { getCalendarData } from "@/lib/admin/calendar-data";
import { nzTodayString } from "@/lib/admin/nz-range";
import { CalendarGrid } from "@/components/admin/calendar-grid";

export const metadata = { title: "Calendar" };

function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; days?: string; location?: string; category?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const days = [7, 14, 30].includes(Number(sp.days)) ? Number(sp.days) : 14;
  const startIso = sp.start && /^\d{4}-\d{2}-\d{2}$/.test(sp.start) ? sp.start : nzTodayString();
  const rangeEndIso = addDaysIso(startIso, days - 1);

  const [locations, categories] = await Promise.all([
    prisma.location.findMany({ orderBy: { name: "asc" } }),
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
  ]);

  const data = await getCalendarData({
    rangeStartIso: startIso,
    rangeEndIso,
    ...(sp.location ? { locationId: locations.find((l) => l.name === sp.location)?.id } : {}),
    ...(sp.category ? { categoryId: categories.find((c) => c.slug === sp.category)?.id } : {}),
  });

  const prevStart = addDaysIso(startIso, -days);
  const nextStart = addDaysIso(startIso, days);

  function makeHref(overrides: Record<string, string | undefined>): string {
    const params = new URLSearchParams();
    const merged = { start: startIso, days: String(days), location: sp.location, category: sp.category, ...overrides };
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v);
    }
    return `/admin/calendar?${params.toString()}`;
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

      <div className="flex flex-wrap gap-3 rounded-sm border border-fog bg-white p-3">
        <div className="flex gap-1">
          {[7, 14, 30].map((d) => (
            <Link
              key={d}
              href={makeHref({ days: String(d) })}
              className={`rounded-sm border px-3 py-1 text-xs ${
                days === d ? "border-rust bg-rust text-white" : "border-fog text-stone hover:border-stone"
              }`}
            >
              {d}d
            </Link>
          ))}
        </div>

        <div className="flex gap-1 text-xs">
          <Link href={makeHref({ location: undefined })} className={`rounded-sm border px-3 py-1 ${!sp.location ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"}`}>All locations</Link>
          {locations.map((l) => (
            <Link key={l.id} href={makeHref({ location: l.name })} className={`rounded-sm border px-3 py-1 ${sp.location === l.name ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"}`}>
              {l.name}
            </Link>
          ))}
        </div>

        <div className="flex gap-1 text-xs">
          <Link href={makeHref({ category: undefined })} className={`rounded-sm border px-3 py-1 ${!sp.category ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"}`}>All categories</Link>
          {categories.map((c) => (
            <Link key={c.id} href={makeHref({ category: c.slug })} className={`rounded-sm border px-3 py-1 ${sp.category === c.slug ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"}`}>
              {c.name}
            </Link>
          ))}
        </div>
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

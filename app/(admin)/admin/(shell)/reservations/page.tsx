export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { nzTodayString } from "@/lib/admin/nz-range";
import { getReservationsData } from "@/lib/admin/reservations-data";
import { ReservationsBoard } from "@/components/admin/reservations-board";

export const metadata = { title: "Reservations" };

function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

function diffDaysInclusive(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  const diff = Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000) + 1;
  return Math.max(1, Math.min(90, diff));
}

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    start?: string;
    end?: string;
    days?: string;
    date?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const todayIso = nzTodayString();
  const hasExplicitEnd = Boolean(sp.end && /^\d{4}-\d{2}-\d{2}$/.test(sp.end));
  const defaultDays = [7, 14, 30].includes(Number(sp.days)) ? Number(sp.days) : 14;
  const startIso = sp.start && /^\d{4}-\d{2}-\d{2}$/.test(sp.start) ? sp.start : todayIso;
  const rawEndIso = hasExplicitEnd ? (sp.end as string) : addDaysIso(startIso, defaultDays - 1);
  const rangeEndIso = rawEndIso < startIso ? startIso : rawEndIso;
  const days = diffDaysInclusive(startIso, rangeEndIso);

  const data = await getReservationsData({
    rangeStartIso: startIso,
    rangeEndIso,
    inspectDateIso: sp.date,
  });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">RESERVATION SHEET &amp; FLEET SCHEDULE</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">
            Reservations
          </h1>
          <p className="mt-1 text-sm text-stone">
            {startIso} to {rangeEndIso} ({days}d) - {data.vehicles.length} vehicles - {data.reservations.length} reservations{data.reservations.filter((r) => r.lifecycle === "cancelled").length > 0 ? ` (${data.reservations.filter((r) => r.lifecycle === "cancelled").length} cancelled)` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="group relative inline-flex items-center gap-1.5 rounded-xl border border-ink px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone">
            <Link href="/admin/bookings/unallocated" className="py-0.5">
              Unallocated
            </Link>
            <span
              tabIndex={0}
              aria-label="About Unallocated bookings"
              className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-current/40 text-[10px] font-bold"
            >
              ?
            </span>
            <span
              role="tooltip"
              className="pointer-events-none invisible absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-fog bg-ink p-3 text-[11px] font-normal leading-relaxed text-bone opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
            >
              Shows bookings that have not yet been assigned to a specific vehicle, so staff can allocate an available vehicle.
            </span>
          </div>
          <Link
            href="/admin/bookings/new"
            className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-rust px-4 text-xs font-semibold text-white transition-colors hover:bg-rust-dark"
          >
            + New reservation
          </Link>
        </div>
      </header>

      <ReservationsBoard
        vehicles={data.vehicles}
        locations={data.locations}
        categories={data.categories}
        reservations={data.reservations}
        blocks={data.blocks}
        range={{ startIso, endIso: rangeEndIso, days }}
        todayIso={todayIso}
        canWrite={auth.role !== "read_only"}
      />
    </div>
  );
}

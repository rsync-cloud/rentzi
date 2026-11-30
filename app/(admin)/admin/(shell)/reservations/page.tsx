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

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    start?: string;
    days?: string;
    date?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const todayIso = nzTodayString();
  const days = [7, 14, 30].includes(Number(sp.days)) ? Number(sp.days) : 14;
  const startIso = sp.start && /^\d{4}-\d{2}-\d{2}$/.test(sp.start) ? sp.start : todayIso;
  const rangeEndIso = addDaysIso(startIso, days - 1);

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
            {startIso} to {rangeEndIso} · {data.vehicles.length} vehicles · {data.reservations.length} reservations
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/bookings/unallocated"
            className="rounded-sm border border-ink px-3.5 py-2 text-xs font-medium text-ink hover:bg-ink hover:text-bone"
          >
            Unallocated
          </Link>
          <Link
            href="/admin/bookings/new"
            className="rounded-sm bg-rust px-4 py-2 text-xs font-medium text-white hover:bg-rust-dark"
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
        range={{ startIso, days }}
        todayIso={todayIso}
        canWrite={auth.role !== "read_only"}
      />
    </div>
  );
}

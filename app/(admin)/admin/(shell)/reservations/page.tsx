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
  const defaultDays = [7, 14, 30].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const startIso = sp.start && /^\d{4}-\d{2}-\d{2}$/.test(sp.start) ? sp.start : addDaysIso(todayIso, -7);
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

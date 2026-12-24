export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { formatNZD } from "@/lib/format";
import { VehicleArchiveButton } from "@/components/admin/vehicle-archive-button";
import { SortableTh } from "@/components/admin/sortable-th";
import { VehiclesFilters } from "@/components/admin/vehicles-filters";

export const metadata = { title: "Vehicles · Admin" };

function parseFirstPhoto(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const first = parsed.find((item) => typeof item === "string" && item.trim().length > 0);
      return first ?? null;
    }
  } catch {
    if (raw.startsWith("http") || raw.startsWith("/")) return raw;
  }
  return null;
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Available":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "On hire":
      return "border-[#0E5468]/25 bg-[#0E5468]/10 text-[#0B3048]";
    case "Maintenance":
      return "border-amber-200 bg-amber-50 text-amber-800";
    default:
      return "border-[#0B3048]/15 bg-[#F4F7FA] text-[#0B3048]/70";
  }
}

export default async function VehiclesListPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    status?: string;
    archived?: string;
    sort?: string;
    dir?: string;
  }>;
}) {
  const auth = await requireAdmin();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const archived = sp.archived === "1";
  const sort = sp.sort ?? "updatedAt";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams = {
    q: sp.q,
    category: sp.category,
    status: sp.status,
    archived: sp.archived,
  };

  const [vehicles, categories, activeCount, archivedCount, activeBreakdown] = await Promise.all([
    prisma.vehicle.findMany({
      where: {
        archived,
        ...(sp.q
          ? {
              OR: [
                { rego: { contains: sp.q } },
                { make: { contains: sp.q } },
                { model: { contains: sp.q } },
              ],
            }
          : {}),
        ...(sp.category ? { category: { slug: sp.category } } : {}),
        ...(sp.status ? { status: sp.status } : {}),
      },
      include: { category: true, location: true },
      orderBy:
        sort === "rego"
          ? { rego: dir }
          : sort === "vehicle"
            ? { make: dir }
            : sort === "category"
              ? { category: { name: dir } }
              : sort === "location"
                ? { location: { name: dir } }
                : sort === "status"
                  ? { status: dir }
                  : sort === "daily"
                    ? { category: { defaultDailyRate: dir } }
                    : { updatedAt: dir },
    }),
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.vehicle.count({ where: { archived: false } }),
    prisma.vehicle.count({ where: { archived: true } }),
    prisma.vehicle.findMany({ where: { archived: false }, select: { status: true } }),
  ]);

  const availableCount = activeBreakdown.filter((v) => v.status === "Available").length;
  const onHireCount = activeBreakdown.filter((v) => v.status === "On hire").length;
  const maintenanceCount = activeBreakdown.filter((v) => v.status === "Maintenance").length;
  const avgOdometer =
    vehicles.length > 0
      ? Math.round(vehicles.reduce((sum, v) => sum + (v.odometer ?? 0), 0) / vehicles.length)
      : 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-[#0B3048]/12 bg-gradient-to-r from-[#0B3048] to-[#0E5468] p-5 text-white shadow-[0_16px_40px_-24px_rgba(11,48,72,0.45)] sm:p-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B9F12F]">
            <span className="h-2 w-2 rounded-full bg-[#B9F12F]" aria-hidden="true" />
            <span>FLEET MANAGEMENT</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
            Vehicles
          </h1>
          <p className="text-xs text-white/80 sm:text-sm lg:whitespace-nowrap">
            Manage individual fleet vehicles, registration &amp; WOF compliance, branch assignments, live statuses, and safe archival without losing booking history.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center rounded-full border border-[#B9F12F]/35 bg-[#B9F12F]/15 px-3 py-1 text-[11px] font-semibold text-[#B9F12F]">
              {activeCount} active · {availableCount} available · {onHireCount} on hire · {maintenanceCount} maintenance
            </span>
            <span className="inline-flex items-center rounded-full border border-[#B9F12F]/35 bg-[#B9F12F]/15 px-3 py-1 text-[11px] font-semibold text-[#B9F12F]">
              {archivedCount} archived
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/vehicles/new"
            className="inline-flex h-9 items-center rounded-full bg-[#B9F12F] px-4 text-xs font-bold text-[#0B3048] shadow-xs transition-opacity hover:opacity-95"
          >
            + New Vehicle
          </Link>
          <a
            href="/api/admin/vehicles/export"
            className="inline-flex h-9 items-center rounded-full border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20"
          >
            Export CSV
          </a>
        </div>
      </header>

      <details className="group rounded-2xl border border-[#0B3048]/12 bg-white shadow-2xs">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-[#0B3048]">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#0E5468]" aria-hidden="true" />
            How vehicle archiving works (safe retirement without losing history)
          </span>
          <span className="rounded-full bg-[#0B3048]/8 px-2.5 py-0.5 text-[10px] font-semibold text-[#0E5468]">
            {archivedCount} archived
          </span>
        </summary>
        <div className="space-y-1.5 border-t border-[#0B3048]/10 px-4 py-3 text-xs text-[#0B3048]/75">
          <p><strong className="text-[#0B3048]">What archiving does:</strong> Retires a vehicle from active searches, quotes, and new allocations without deleting the record.</p>
          <p><strong className="text-[#0B3048]">Preserved history:</strong> Past bookings, payments, inspections, expenses, and audit logs remain intact.</p>
          <p><strong className="text-[#0B3048]">Guardrails:</strong> Vehicles with active or upcoming bookings are blocked from archiving until resolved.</p>
        </div>
      </details>

      <VehiclesFilters
        categories={categories}
        archived={archived}
        activeCount={activeCount}
        archivedCount={archivedCount}
      />

      <div className="overflow-hidden rounded-3xl border border-[#0B3048]/12 bg-white shadow-[0_14px_38px_-22px_rgba(11,48,72,0.28)]">
        <div className="max-h-[68vh] overflow-y-auto overflow-x-hidden">
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-[#0B3048]/10 bg-[#F4F7FA] text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B3048]/65">
                <SortableTh label="Rego" column="rego" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
                <SortableTh label="Vehicle" column="vehicle" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
                <SortableTh label="Category" column="category" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
                <SortableTh label="Branch" column="location" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
                <SortableTh label="Status" column="status" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
                <SortableTh label="Daily" column="daily" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" align="right" />
                <th className="w-[210px] px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B3048]/8">
              {vehicles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-xs text-[#0B3048]/65">
                    No matching vehicles found. Try clearing filters or adding a vehicle.
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => {
                  const thumb = parseFirstPhoto(v.photos);
                  return (
                    <tr key={v.id} className="transition-colors hover:bg-[#F8FAFC]">
                      <td className="px-3 py-3 font-mono text-[11px] font-bold text-[#0B3048] whitespace-nowrap">
                        {v.rego}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt={`${v.make} ${v.model}`} className="h-10 w-14 shrink-0 rounded-lg border border-[#0B3048]/10 object-cover" />
                          ) : (
                            <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#0B3048]/20 bg-[#F4F7FA] text-[9px] text-[#0B3048]/45">
                              No photo
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-display text-xs font-bold text-[#0B3048]">{v.make} {v.model}</p>
                            <p className="truncate text-[10px] text-[#0B3048]/55 tabular-nums">{v.year} · {v.transmission} · {v.fuelType}</p>
                          </div>
                        </div>
                      </td>
                      <td className="truncate px-3 py-3 text-[11px] font-semibold text-[#0B3048]">{v.category.name}</td>
                      <td className="truncate px-3 py-3 text-[11px] text-[#0B3048]/80">{v.location.name}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(v.status)}`}>
                          {v.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-display text-xs font-bold tabular-nums text-[#0B3048] whitespace-nowrap">
                        {formatNZD(v.category.defaultDailyRate)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <Link
                            href={`/admin/vehicles/${v.id}/edit`}
                            className="inline-flex h-7 items-center rounded-full bg-[#0B3048] px-2.5 text-[11px] font-bold text-[#B9F12F] hover:opacity-90"
                          >
                            Edit
                          </Link>
                          <Link
                            href={`/admin/vehicles/${v.id}`}
                            className="inline-flex h-7 items-center rounded-full border border-[#0B3048]/15 bg-white px-2.5 text-[11px] font-semibold text-[#0B3048] hover:bg-[#F4F7FA]"
                          >
                            View
                          </Link>
                          <VehicleArchiveButton vehicleId={v.id} archived={v.archived} rego={v.rego} compact />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#0B3048]/10 bg-[#F4F7FA] px-4 py-2.5 text-[11px] text-[#0B3048]/70">
          <span>Showing <strong className="tabular-nums text-[#0B3048]">{vehicles.length}</strong> {archived ? "archived" : "active"} vehicles</span>
        </div>
      </div>
    </div>
  );
}

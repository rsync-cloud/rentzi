import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { formatNZD } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { VehicleArchiveButton } from "@/components/admin/vehicle-archive-button";
import { SortableTh } from "@/components/admin/sortable-th";
import { VehiclesFilters } from "@/components/admin/vehicles-filters";

export const metadata = { title: "Vehicles · Admin" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function nzDateStartUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00+13:00`);
}

function nzDateEndUtc(iso: string): Date {
  return new Date(`${iso}T23:59:59.999+13:00`);
}

export default async function VehiclesListPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    status?: string;
    archived?: string;
    updatedFrom?: string;
    updatedTo?: string;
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
    updatedFrom: sp.updatedFrom,
    updatedTo: sp.updatedTo,
  };

  const fromIso = sp.updatedFrom && DATE_RE.test(sp.updatedFrom) ? sp.updatedFrom : undefined;
  const toIso = sp.updatedTo && DATE_RE.test(sp.updatedTo) ? sp.updatedTo : undefined;
  const fromDate = fromIso ? nzDateStartUtc(fromIso) : undefined;
  const toDate = toIso ? nzDateEndUtc(toIso) : undefined;

  const vehicles = await prisma.vehicle.findMany({
    where: {
      archived,
      ...(sp.q
        ? {
            OR: [
              { rego: { contains: sp.q, mode: "insensitive" } },
              { make: { contains: sp.q, mode: "insensitive" } },
              { model: { contains: sp.q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(sp.category ? { category: { slug: sp.category } } : {}),
      ...(sp.status ? { status: sp.status } : {}),
      ...(fromDate || toDate
        ? {
            updatedAt: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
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
                  ? { dailyRate: dir }
                  : { updatedAt: dir },
  });

  const categories = await prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } });

  const availableCount = vehicles.filter((v) => v.status === "Available").length;
  const onHireCount = vehicles.filter((v) => v.status === "On hire").length;
  const maintenanceCount = vehicles.filter((v) => v.status === "Maintenance").length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">FLEET MANAGEMENT</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Vehicles
          </h1>
          <p className="mt-1 text-sm text-stone">
            {vehicles.length} {archived ? "archived" : "active"} vehicle{vehicles.length === 1 ? "" : "s"}
            {!archived && vehicles.length > 0
              ? ` · ${availableCount} available · ${onHireCount} on hire · ${maintenanceCount} maintenance`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/vehicles/new"
            className="rounded-full bg-rust px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark"
          >
            + Add vehicle
          </Link>
          <a
            href="/api/admin/vehicles/export"
            className="rounded-full border border-fog bg-bone px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-white"
          >
            Export CSV
          </a>
        </div>
      </header>

      <details className="rounded-2xl border border-fog bg-white p-4 text-xs shadow-xs">
        <summary className="cursor-pointer font-semibold text-ink">
          How vehicle archiving works (safe retirement without losing history)
        </summary>
        <div className="mt-3 space-y-1.5 text-stone">
          <p>
            <strong className="text-ink">What archiving does:</strong> Retires a vehicle from active customer searches, new quotes, and new booking allocations without deleting the database record.
          </p>
          <p>
            <strong className="text-ink">Preserved history:</strong> Past bookings, payments, inspections, recorded expenses, and audit log entries stay intact for reporting and compliance.
          </p>
          <p>
            <strong className="text-ink">Reversing it:</strong> Unarchiving restores the vehicle to active fleet workflows when ready.
          </p>
        </div>
      </details>

      <VehiclesFilters categories={categories} archived={archived} />

      <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <tr>
              <SortableTh
                label="Rego"
                column="rego"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/vehicles"
              />
              <SortableTh
                label="Make / model"
                column="vehicle"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/vehicles"
              />
              <SortableTh
                label="Category"
                column="category"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/vehicles"
              />
              <SortableTh
                label="Location"
                column="location"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/vehicles"
              />
              <SortableTh
                label="Status"
                column="status"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/vehicles"
              />
              <SortableTh
                label="Daily"
                column="daily"
                currentSort={sort}
                currentDir={dir}
                searchParams={sortParams}
                basePath="/admin/vehicles"
                align="right"
              />
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-fog/70">
            {vehicles.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-14 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-fog bg-bone text-stone">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        className="h-6 w-6"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                        />
                      </svg>
                    </div>
                    <h3 className="mt-3.5 font-display text-lg font-semibold text-ink">
                      No matching vehicles found
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone">
                      Try adjusting your search query, category, status, or updated date range, or switch between active and archived fleet.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <Link
                        href={archived ? "/admin/vehicles?archived=1" : "/admin/vehicles"}
                        className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                      >
                        Clear filters
                      </Link>
                      <Link
                        href="/admin/vehicles/new"
                        className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rust-dark"
                      >
                        + Add vehicle
                      </Link>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              vehicles.map((v) => (
                <tr key={v.id} className="transition-colors hover:bg-bone/40">
                  <td className="p-3 font-mono text-xs font-semibold text-ink">{v.rego}</td>
                  <td className="p-3 text-ink">
                    <span className="font-medium">{v.make} {v.model}</span>{" "}
                    <span className="text-xs text-stone">{v.year}</span>
                  </td>
                  <td className="p-3 text-xs text-stone">{v.category.name}</td>
                  <td className="p-3 text-xs text-stone">{v.location.name}</td>
                  <td className="p-3">
                    <Badge
                      variant={
                        v.status === "Available"
                          ? "success"
                          : v.status === "Maintenance"
                            ? "warning"
                            : "default"
                      }
                    >
                      {v.status}
                    </Badge>
                  </td>
                  <td className="p-3 text-right price-mono text-xs font-semibold text-ink">
                    {formatNZD(v.dailyRate)}
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/vehicles/${v.id}`}
                        className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                      >
                        View
                      </Link>
                      <Link
                        href={`/admin/vehicles/${v.id}/edit`}
                        className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                      >
                        Edit
                      </Link>
                      <VehicleArchiveButton
                        vehicleId={v.id}
                        archived={v.archived}
                        rego={v.rego}
                        compact
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

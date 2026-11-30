import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { formatNZD } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { VehicleArchiveButton } from "@/components/admin/vehicle-archive-button";
import { SortableTh } from "@/components/admin/sortable-th";

export const metadata = { title: "Vehicles · Admin" };

export default async function VehiclesListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; archived?: string; sort?: string; dir?: string }>;
}) {
  const auth = await requireAdmin();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const archived = sp.archived === "1";
  const sort = sp.sort ?? "updatedAt";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams = { q: sp.q, category: sp.category, status: sp.status, archived: sp.archived };

  const vehicles = await prisma.vehicle.findMany({
    where: {
      archived,
      ...(sp.q ? {
        OR: [
          { rego: { contains: sp.q, mode: "insensitive" } },
          { make: { contains: sp.q, mode: "insensitive" } },
          { model: { contains: sp.q, mode: "insensitive" } },
        ],
      } : {}),
      ...(sp.category ? { category: { slug: sp.category } } : {}),
      ...(sp.status ? { status: sp.status } : {}),
    },
    include: { category: true, location: true },
    orderBy:
      sort === "rego" ? { rego: dir }
      : sort === "vehicle" ? { make: dir }
      : sort === "category" ? { category: { name: dir } }
      : sort === "location" ? { location: { name: dir } }
      : sort === "status" ? { status: dir }
      : sort === "daily" ? { dailyRate: dir }
      : { updatedAt: dir },
  });

  const categories = await prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">FLEET</p>
          <h1 className="mt-2 text-3xl text-ink">Vehicles</h1>
          <p className="mt-2 text-sm text-stone">
            {vehicles.length} {archived ? "archived" : "active"} vehicles
          </p>
        </div>
        
      
        

      
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/vehicles/new" className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
          + Add vehicle
        </Link>
          <a
          href="/api/admin/vehicles/export"
          className="rounded-sm border border-fog bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-bone"
        >
          Export CSV
        </a>
        </div>
      </header>

      
      <details className="rounded-sm border border-fog bg-white p-4 text-xs">
        <summary className="cursor-pointer font-medium text-ink">
          How vehicle archiving works (safe retirement without losing history)
        </summary>
        <div className="mt-3 space-y-1.5 text-stone">
          <p><strong className="text-ink">What archiving does:</strong> Retires a vehicle from active customer searches, new quotes, and new booking allocations without deleting the database record.</p>
          <p><strong className="text-ink">Preserved history:</strong> Past bookings, payments, inspections, recorded expenses, and audit log entries stay intact for reporting and compliance.</p>
          <p><strong className="text-ink">Reversing it:</strong> Unarchiving restores the vehicle to active fleet workflows when ready.</p>
        </div>
      </details>

<form className="grid gap-2 rounded-sm border border-fog bg-white p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q}
          placeholder="Search rego, make, model"
          className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
        <select name="category" defaultValue={sp.category ?? ""} className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
          <option value="">Any status</option>
          <option>Available</option><option>On hire</option><option>Maintenance</option><option>Retired</option>
        </select>
        <div className="flex gap-2">
          <button type="submit" className="rounded-sm bg-bush px-3 py-2 text-sm font-medium text-bone">Filter</button>
          <Link href="/admin/vehicles" className="rounded-sm border border-ink px-3 py-2 text-sm font-medium text-ink">Reset</Link>
          <Link
            href={archived ? "/admin/vehicles" : "/admin/vehicles?archived=1"}
            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-sm border px-3 py-2 text-xs font-semibold transition-colors ${
              archived
                ? "border-rust bg-rust/10 text-rust hover:bg-rust hover:text-white"
                : "border-ink/30 bg-white text-ink hover:border-ink hover:bg-bone"
            }`}
          >
            {archived ? "View active" : "View archived"}
          </Link>
        </div>
</form>

      <div className="overflow-visible rounded-sm border border-fog bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <SortableTh label="Rego" column="rego" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
              <SortableTh label="Make / model" column="vehicle" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
              <SortableTh label="Category" column="category" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
              <SortableTh label="Location" column="location" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
              <SortableTh label="Status" column="status" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
              <SortableTh label="Daily" column="daily" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/vehicles" />
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {vehicles.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-sm text-stone">No vehicles.</td></tr>
            ) : vehicles.map((v) => (
              <tr key={v.id} className="border-t border-fog">
                <td className="p-3 font-mono text-xs">{v.rego}</td>
                <td className="p-3 text-ink">{v.make} {v.model} <span className="text-stone">{v.year}</span></td>
                <td className="p-3 text-stone">{v.category.name}</td>
                <td className="p-3 text-stone">{v.location.name}</td>
                <td className="p-3">
                  <Badge variant={v.status === "Available" ? "success" : v.status === "Maintenance" ? "warning" : "default"}>
                    {v.status}
                  </Badge>
                </td>
                <td className="p-3 price-mono text-xs">{formatNZD(v.dailyRate)}</td>
                <td className="p-3 text-right">
                  <div className="inline-flex items-center justify-end gap-2">
                    <Link href={`/admin/vehicles/${v.id}`} className="text-xs font-medium text-rust hover:underline">View</Link>
                    <span className="text-stone/40">·</span>
                    <Link href={`/admin/vehicles/${v.id}/edit`} className="text-xs font-medium text-rust hover:underline">Edit</Link>
                    <span className="text-stone/40">·</span>
                    <VehicleArchiveButton
                      vehicleId={v.id}
                      archived={v.archived}
                      rego={v.rego}
                      compact
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
</div>
  );
}

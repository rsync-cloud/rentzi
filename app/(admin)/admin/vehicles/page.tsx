import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { formatNZD } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Vehicles · Admin" };

export default async function VehiclesListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; archived?: string }>;
}) {
  const auth = await requireAdmin();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const archived = sp.archived === "1";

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
    orderBy: { updatedAt: "desc" },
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
        <Link href="/admin/vehicles/new" className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
          + Add vehicle
        </Link>
      </header>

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
          <Link href={archived ? "/admin/vehicles" : "/admin/vehicles?archived=1"} className="rounded-sm border border-fog px-3 py-2 text-xs text-stone">
            {archived ? "Active" : "Archived"}
          </Link>
        </div>
      </form>

      <div className="overflow-hidden rounded-sm border border-fog bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <th className="p-3">Rego</th>
              <th className="p-3">Make / model</th>
              <th className="p-3">Category</th>
              <th className="p-3">Location</th>
              <th className="p-3">Status</th>
              <th className="p-3">Daily</th>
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
                  <Link href={`/admin/vehicles/${v.id}`} className="text-xs font-medium text-rust hover:underline">View</Link>
                  {" · "}
                  <Link href={`/admin/vehicles/${v.id}/edit`} className="text-xs font-medium text-rust hover:underline">Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

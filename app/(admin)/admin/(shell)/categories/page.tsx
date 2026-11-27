import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { CategoryRateEditor } from "@/components/admin/category-rate-editor";

export const metadata = { title: "Category rates" };

export default async function CategoriesPage() {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) {
    redirect(
      auth.reason === "unauthenticated"
        ? "/admin/login"
        : auth.reason === "mfa_required"
          ? "/admin/mfa"
          : "/admin",
    );
  }

  const categories = await prisma.vehicleCategory.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { vehicles: true } },
    },
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">FLEET</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">
          Category rates
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-stone">
          The daily rate below is used for <strong className="text-ink">instant quote
          estimates</strong> on the public site. Each vehicle also has its own
          individual rate, which is what a customer actually pays when they book
          a specific vehicle. The category rate is the estimate shown to a
          customer before they choose a vehicle.
        </p>
        <p className="mt-2 max-w-2xl text-xs text-stone">
          Example: a Compact category rate of {formatNZD(5500)} means a
          &quot;Compact&quot; quote for 3 days shows{" "}
          {formatNZD(5500 * 3)} (before discounts and out-of-hours fees).
          Actual booking price depends on the specific vehicle selected.
        </p>
      </header>

      <div className="rounded-sm border border-fog bg-bone px-4 py-3 text-xs text-stone">
        <strong className="text-ink">Scope:</strong> changing a rate affects{" "}
        <strong className="text-ink">new quotes only</strong>. Existing quotes
        and confirmed bookings keep the rate they were created at (quotes store
        their own total; bookings recompute from the vehicle rate). Historical
        documents are never retroactively repriced.
      </div>

      <div className="overflow-hidden rounded-sm border border-fog bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <th className="p-3">Category</th>
              <th className="p-3">Slug</th>
              <th className="p-3 text-center">Vehicles</th>
              <th className="p-3 text-right">Daily rate (NZD)</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.id} className="border-t border-fog">
                <td className="p-3 text-ink">{cat.name}</td>
                <td className="p-3 font-mono text-xs text-stone">{cat.slug}</td>
                <td className="p-3 text-center text-xs text-stone">
                  {cat._count.vehicles > 0 ? (
                    <Link
                      href={`/admin/vehicles?category=${cat.slug}`}
                      className="text-rust hover:underline"
                    >
                      {cat._count.vehicles}
                    </Link>
                  ) : (
                    <span>0</span>
                  )}
                </td>
                <td className="p-3 text-right price-mono text-xs text-ink">
                  {formatNZD(cat.defaultDailyRate)}
                </td>
                <td className="p-3 text-right">
                  <CategoryRateEditor
                    categoryId={cat.id}
                    categoryName={cat.name}
                    currentRateCents={cat.defaultDailyRate}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-stone">
        <strong className="text-ink">Note:</strong> rate changes are audit-logged.
        See <Link href="/admin/audit-log?entity=VehicleCategory" className="text-rust hover:underline">audit log</Link> for history.
      </p>
    </div>
  );
}

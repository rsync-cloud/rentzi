import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { CategoryRateEditor } from "@/components/admin/category-rate-editor";
import { FieldHint } from "@/components/ui/field-hint";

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
      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">FLEET</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          Category rates
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone">
          The daily rate below powers <strong className="text-ink">instant quote estimates</strong> on the public site. Individual vehicles keep their own daily rates for specific bookings.
        </p>
        <p className="mt-2 max-w-2xl rounded-2xl bg-bone/80 px-3.5 py-2.5 text-xs text-stone">
          <strong className="text-ink">Example:</strong> A Compact daily rate of {formatNZD(5500)} produces a 3-day quote estimate of{" "}
          <span className="price-mono font-semibold text-ink">{formatNZD(5500 * 3)}</span> before discounts and out-of-hours fees.
        </p>
      </header>

      <div className="rounded-3xl border border-fog bg-bone/70 px-5 py-4 text-xs leading-relaxed text-stone shadow-2xs">
        <strong className="text-ink">Scope:</strong> Rate updates apply to{" "}
        <strong className="text-ink">new quotes only</strong>. Existing quotes and confirmed bookings preserve their original pricing and are never retroactively repriced.
      </div>

      <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <tr>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Slug</th>
              <th className="p-3.5 text-center">
                <span className="inline-flex items-center justify-center">
                  Vehicles
                  <FieldHint text="Active fleet vehicles assigned to this category." />
                </span>
              </th>
              <th className="p-3.5 text-right">
                <span className="inline-flex items-center justify-end">
                  Daily rate (NZD)
                  <FieldHint text="Default daily rate used for instant public quote estimates in NZD." />
                </span>
              </th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-fog/70">
            {categories.map((cat) => (
              <tr key={cat.id} className="transition-colors hover:bg-bone/30">
                <td className="p-3.5 font-semibold text-ink">{cat.name}</td>
                <td className="p-3.5 font-mono text-xs text-stone">{cat.slug}</td>
                <td className="p-3.5 text-center text-xs">
                  {cat._count.vehicles > 0 ? (
                    <Link
                      href={`/admin/vehicles?category=${cat.slug}`}
                      className="inline-flex items-center rounded-full bg-bone px-2.5 py-0.5 font-semibold text-rust transition-colors hover:bg-rust hover:text-white"
                    >
                      {cat._count.vehicles}
                    </Link>
                  ) : (
                    <span className="rounded-full bg-fog/70 px-2.5 py-0.5 text-xs font-medium text-stone">
                      0
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap p-3.5 text-right price-mono text-xs font-semibold text-ink">
                  {formatNZD(cat.defaultDailyRate)}
                </td>
                <td className="whitespace-nowrap p-3.5 text-right">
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
        <strong className="text-ink">Audit trail:</strong> Rate changes are recorded automatically. View history in the{" "}
        <Link href="/admin/audit-log?entity=VehicleCategory" className="font-semibold text-rust hover:underline">
          audit log
        </Link>
        .
      </p>
    </div>
  );
}

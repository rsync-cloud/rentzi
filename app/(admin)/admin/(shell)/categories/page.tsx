export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { CategoryCatalogManager, type CategoryRow } from "@/components/admin/category-catalog-manager";

export const metadata = { title: "Category" };

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams?: Promise<{ new?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const openCreateInitially = sp?.new === "1" || sp?.new === "true";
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
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { vehicles: { where: { archived: false } } } },
    },
  });

  const rows: CategoryRow[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    vehicleType: c.vehicleType,
    seats: c.seats,
    transmission: c.transmission,
    fuelType: c.fuelType,
    defaultDailyRate: c.defaultDailyRate,
    oneWayEligible: c.oneWayEligible,
    active: c.active,
    sortOrder: c.sortOrder,
    tag: c.tag ?? "NONE",
    images: parseStringArray(c.images) ?? [],
    coverImage: c.coverImage ?? null,
    description: c.description,
    vehicleCount: c._count.vehicles,
  }));

  return (
    <div className="space-y-6">
      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">FLEET CATALOG</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          Categories
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone">
          Manage vehicle categories, daily rates, up to 5 images per category with cover selection, and drag-and-drop display order.
        </p>
      </header>

      <CategoryCatalogManager categories={rows} initialOpenCreate={openCreateInitially} />

      <p className="text-xs text-stone">
        <strong className="text-ink">Audit trail:</strong> Category updates are recorded automatically. View history in the{" "}
        <Link href="/admin/audit-log?entity=VehicleCategory" className="font-semibold text-rust hover:underline">
          audit log
        </Link>
        .
      </p>
    </div>
  );
}

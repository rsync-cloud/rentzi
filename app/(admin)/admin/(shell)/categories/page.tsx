export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { CategoryCatalogManager, type CategoryRow } from "@/components/admin/category-catalog-manager";
import type { CategoryTagDTO } from "@/lib/category-tags";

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

  const [categories, tags, locations] = await Promise.all([
    prisma.vehicleCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { vehicles: { where: { archived: false } } } },
        categoryTags: {
          orderBy: { sortOrder: "asc" },
          include: { tag: true },
        },
        categoryLocations: {
          where: { location: { active: true } },
          include: { location: { select: { id: true, name: true } } },
        },
      },
    }),
    prisma.categoryTag.findMany({
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      include: { _count: { select: { categories: true } } },
    }),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const rows: CategoryRow[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    vehicleType: c.vehicleType,
    seats: c.seats,
    transmission: c.transmission,
    fuelType: c.fuelType,
    fuelAverage: c.fuelAverage ?? null,
    fiveStarSafety: Boolean(c.fiveStarSafety),
    defaultDailyRate: c.defaultDailyRate,
    oneWayEligible: c.oneWayEligible,
    active: c.active,
    sortOrder: c.sortOrder,
    tag: c.tag ?? "NONE",
    tagIds: c.categoryTags.map((ct) => ct.tagId),
    locationIds: c.categoryLocations.map((cl) => cl.locationId),
    branchNames: c.categoryLocations.map((cl) => cl.location.name).sort(),
    tags: c.categoryTags.map((ct) => ({
      id: ct.tag.id,
      key: ct.tag.key,
      label: ct.tag.label,
      bgColor: ct.tag.bgColor,
      textColor: ct.tag.textColor,
      badgeClass: ct.tag.badgeClass,
      sortOrder: ct.tag.sortOrder,
      active: ct.tag.active,
    })),
    images: parseStringArray(c.images) ?? [],
    coverImage: c.coverImage ?? null,
    description: c.description,
    vehicleCount: c._count.vehicles,
  }));

  const tagDtos: CategoryTagDTO[] = tags.map((t) => ({
    id: t.id,
    key: t.key,
    label: t.label,
    bgColor: t.bgColor,
    textColor: t.textColor,
    badgeClass: t.badgeClass,
    sortOrder: t.sortOrder,
    active: t.active,
    categoryCount: t._count.categories,
  }));

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-[#0B3048] bg-gradient-to-br from-[#0B3048] to-[#0E5468] p-5 text-white shadow-[0_12px_28px_-12px_rgba(11,48,72,0.45)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[#B9F12F]" />
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
                FLEET CATALOG
              </p>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white md:text-3xl">
              Categories
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-white/75 lg:whitespace-nowrap">
              Manage vehicle categories, reusable multi-tag badges, daily rates, cover images, and drag-and-drop display order.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-[#B9F12F]/40 bg-[#B9F12F]/15 px-3.5 py-1.5 font-semibold text-[#B9F12F]">
              {rows.length} Active Categories
            </span>
            <span className="rounded-full border border-[#B9F12F]/40 bg-[#B9F12F]/15 px-3.5 py-1.5 font-semibold text-[#B9F12F]">
              {tagDtos.filter((t) => t.active).length} Active tags
            </span>
          </div>
        </div>
      </header>

      <CategoryCatalogManager
        categories={rows}
        tags={tagDtos}
        locations={locations}
        initialOpenCreate={openCreateInitially}
      />

      <p className="text-xs text-stone">
        <strong className="text-ink">Audit trail:</strong> Category and tag updates are recorded automatically. View history in the{" "}
        <Link href="/admin/audit-log?entity=VehicleCategory" className="font-semibold text-rust hover:underline">
          audit log
        </Link>
        .
      </p>
    </div>
  );
}

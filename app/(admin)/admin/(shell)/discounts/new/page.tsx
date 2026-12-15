export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { PromoCodeForm } from "@/components/admin/promo-code-form";

export const metadata = { title: "New promo code" };

export default async function NewPromoPage() {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) redirect("/admin");

  const [locations, categories] = await Promise.all([
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/admin/discounts"
        className="inline-flex items-center rounded-full border border-fog bg-white px-3.5 py-1.5 text-xs font-semibold text-stone transition-colors hover:border-rust hover:text-rust"
      >
        &larr; Back to promo codes
      </Link>
      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">MARKETING</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          New promo code
        </h1>
      </header>
      <PromoCodeForm
        mode="create"
        locations={locations.map((l) => ({ id: l.id, name: l.name }))}
        categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
      />
    </div>
  );
}

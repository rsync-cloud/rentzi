import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { PromoCodeForm } from "@/components/admin/promo-code-form";
import { formatNZD, formatDate } from "@/lib/format";
import { DeletePromoButton } from "@/components/admin/delete-promo-button";

export const metadata = { title: "Edit promo code" };

export default async function EditPromoPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) redirect("/admin");

  const { id } = await params;
  const [promo, locations, categories] = await Promise.all([
    prisma.promoCode.findUnique({
      where: { id },
      include: { redemptions: { orderBy: { createdAt: "desc" }, take: 20 } },
    }),
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!promo) notFound();

  const used = promo.redemptions.length;
  const totalDiscount = promo.redemptions.reduce((s, r) => s + r.discountAmount, 0);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/admin/discounts" className="text-xs text-stone hover:text-ink">Back to promo codes</Link>
      <header>
        <p className="eyebrow">MARKETING</p>
        <h1 className="mt-2 font-mono text-2xl font-semibold text-ink md:text-3xl">{promo.code}</h1>
        <p className="mt-1 text-sm text-stone">
          {used} redemption{used === 1 ? "" : "s"} · {formatNZD(totalDiscount)} given away
        </p>
      </header>

      <PromoCodeForm
        mode="edit"
        locations={locations.map((l) => ({ id: l.id, name: l.name }))}
        categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
        initial={{
          id: promo.id,
          code: promo.code,
          type: promo.type as "Fixed" | "Percent",
          value: promo.type === "Fixed" ? promo.value / 100 : promo.value,
          startDate: promo.startDate?.toISOString().slice(0, 10) ?? "",
          endDate: promo.endDate?.toISOString().slice(0, 10) ?? "",
          totalLimit: promo.totalLimit?.toString() ?? "",
          perCustomerLimit: promo.perCustomerLimit?.toString() ?? "",
          minDays: promo.minDays?.toString() ?? "",
          minSpend: promo.minSpend ? (promo.minSpend / 100).toFixed(2) : "",
          eligibleLocations: promo.eligibleLocations,
          eligibleCategories: promo.eligibleCategories,
          active: promo.active,
        }}
      />

      {promo.redemptions.length > 0 && (
        <section className="rounded-sm border border-fog bg-white p-5">
          <p className="eyebrow mb-3">RECENT REDEMPTIONS</p>
          <ul className="space-y-2 text-sm">
            {promo.redemptions.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 border-b border-fog/60 pb-2">
                <div className="flex items-center gap-3">
                  {r.bookingId ? (
                    <Link
                      href={`/admin/bookings/${r.bookingId}`}
                      className="price-mono text-xs text-rust hover:underline"
                    >
                      View booking &rarr;
                    </Link>
                  ) : (
                    <span className="text-xs text-stone">Booking removed</span>
                  )}
                  <span className="text-xs text-stone">{formatDate(r.createdAt)}</span>
                </div>
                <span className="price-mono text-ink">{formatNZD(r.discountAmount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {used === 0 && (
        <section className="rounded-sm border border-error/40 bg-error/5 p-5">
          <p className="eyebrow text-error">DANGER ZONE</p>
          <p className="mt-2 text-sm text-stone">
            This code has never been redeemed. You can delete it permanently.
          </p>
          <div className="mt-3">
            <DeletePromoButton promoId={promo.id} promoCode={promo.code} />
          </div>
        </section>
      )}
    </div>
  );
}

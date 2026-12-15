export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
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
      include: {
        redemptions: {
          include: {
            booking: {
              select: {
                id: true,
                reference: true,
                status: true,
                customer: {
                  select: {
                    firstName: true,
                    lastName: true,
                    user: { select: { email: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    }),
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.vehicleCategory.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!promo) notFound();

  const used = promo.redemptions.length;
  const totalDiscount = promo.redemptions.reduce((s, r) => s + r.discountAmount, 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/admin/discounts"
        className="inline-flex items-center rounded-full border border-fog bg-white px-3.5 py-1.5 text-xs font-semibold text-stone transition-colors hover:border-rust hover:text-rust"
      >
        &larr; Back to promo codes
      </Link>
      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">MARKETING</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-semibold text-ink md:text-3xl">
            {promo.code}
          </h1>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
              promo.active
                ? "bg-emerald-100 text-emerald-900"
                : "bg-fog text-stone"
            }`}
          >
            {promo.active ? "Active" : "Inactive"}
          </span>
        </div>
        <p className="mt-1 text-sm text-stone">
          {used} redemption{used === 1 ? "" : "s"}
          {promo.totalLimit ? ` of ${promo.totalLimit} limit` : ""} &middot;{" "}
          <span className="price-mono font-semibold text-ink">{formatNZD(totalDiscount)}</span> given away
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
          eligibleLocations: parseStringArray(promo.eligibleLocations),
          eligibleCategories: parseStringArray(promo.eligibleCategories),
          active: promo.active,
        }}
      />

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="eyebrow text-rust">USAGE HISTORY</p>
          <span className="rounded-full bg-bone px-3 py-0.5 text-xs font-semibold text-stone">
            {used} total
          </span>
        </div>
        {promo.redemptions.length === 0 ? (
          <p className="text-xs text-stone">No redemptions recorded for this promo code yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
                <tr>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Booking</th>
                  <th className="px-3.5 py-2.5">Customer</th>
                  <th className="px-3.5 py-2.5 text-right">Discount given</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fog/70">
                {promo.redemptions.map((r) => {
                  const customerName = r.booking?.customer
                    ? `${r.booking.customer.firstName} ${r.booking.customer.lastName}`.trim() ||
                      r.booking.customer.user?.email ||
                      "Customer"
                    : "Customer";
                  return (
                    <tr key={r.id} className="transition-colors hover:bg-bone/30">
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-stone">
                        {formatDate(r.createdAt)}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs">
                        {r.booking ? (
                          <Link
                            href={`/admin/bookings/${r.booking.id}`}
                            className="price-mono font-semibold text-rust hover:underline"
                          >
                            {r.booking.reference}
                          </Link>
                        ) : (
                          <span className="text-stone">Booking removed</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs text-ink">{customerName}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right price-mono text-xs font-semibold text-ink">
                        {formatNZD(r.discountAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-stone">DELETE PROMO CODE</p>
        <p className="mt-2 text-sm text-stone">
          {used === 0
            ? "This promo code has not been redeemed yet and can be deleted permanently."
            : `This promo code has ${used} redemption${used === 1 ? "" : "s"} and cannot be deleted. Deactivate it instead to stop new redemptions.`}
        </p>
        <div className="mt-3">
          <DeletePromoButton promoId={promo.id} promoCode={promo.code} usedCount={used} />
        </div>
      </section>
    </div>
  );
}

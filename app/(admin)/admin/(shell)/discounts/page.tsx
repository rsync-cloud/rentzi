import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { getPromoCodes, promoStats } from "@/lib/admin/discounts-data";
import { formatNZD, formatDate } from "@/lib/format";
import { TogglePromoButton } from "@/components/admin/toggle-promo-button";

export const metadata = { title: "Discounts" };

export default async function DiscountsPage() {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/admin");

  const promos = await getPromoCodes();

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">MARKETING</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Promo codes</h1>
          <p className="mt-1 text-sm text-stone">{promos.length} codes</p>
        </div>
        <Link href="/admin/discounts/new" className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
          + New promo code
        </Link>
      </header>

      {promos.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          No promo codes yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Discount</th>
                <th className="p-3">Window</th>
                <th className="p-3">Usage</th>
                <th className="p-3 text-right">Total given</th>
                <th className="p-3">Status</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {promos.map((p) => {
                const stats = promoStats(p);
                return (
                  <tr key={p.id} className="border-t border-fog">
                    <td className="p-3">
                      <Link href={`/admin/discounts/${p.id}`} className="price-mono text-xs font-medium text-rust hover:underline">
                        {p.code}
                      </Link>
                    </td>
                    <td className="p-3 text-ink">
                      {p.type === "Percent" ? `${p.value}%` : formatNZD(p.value)}
                    </td>
                    <td className="p-3 text-xs text-stone">
                      {p.startDate || p.endDate ? (
                        <>
                          {p.startDate ? formatDate(p.startDate) : "any"} → {p.endDate ? formatDate(p.endDate) : "any"}
                        </>
                      ) : (
                        "Always"
                      )}
                    </td>
                    <td className="p-3 text-xs text-stone">
                      {stats.used}
                      {p.totalLimit ? ` / ${p.totalLimit}` : ""} used
                    </td>
                    <td className="p-3 text-right price-mono text-xs">{formatNZD(stats.totalDiscount)}</td>
                    <td className="p-3">
                      <span className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                        p.active ? "bg-success/10 text-success" : "bg-fog text-stone"
                      }`}>
                        {p.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <TogglePromoButton promoId={p.id} active={p.active} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

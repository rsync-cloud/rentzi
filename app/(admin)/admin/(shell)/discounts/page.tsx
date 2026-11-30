import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { getPromoCodes, promoStats } from "@/lib/admin/discounts-data";
import { formatNZD, formatDate } from "@/lib/format";
import { TogglePromoButton } from "@/components/admin/toggle-promo-button";
import { SortableTh } from "@/components/admin/sortable-th";

export const metadata = { title: "Discounts" };

export default async function DiscountsPage({ searchParams }: { searchParams: Promise<{ sort?: string; dir?: string }> }) {
  const sp = await searchParams;
  const sort = sp.sort ?? "";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams: Record<string, string | undefined> = {};
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/admin");

  const rawPromos = await getPromoCodes();
  const promos = [...rawPromos].sort((a, b) => {
    const mult = dir === "asc" ? 1 : -1;
    switch (sort) {
      case "code": return a.code.localeCompare(b.code) * mult;
      case "discount": return (a.value - b.value) * mult;
      case "window": return ((a.startDate ? new Date(a.startDate).getTime() : 0) - (b.startDate ? new Date(b.startDate).getTime() : 0)) * mult;
      case "usage": return (promoStats(a).used - promoStats(b).used) * mult;
      case "totalGiven": return (promoStats(a).totalDiscount - promoStats(b).totalDiscount) * mult;
      case "status": return (Number(a.active) - Number(b.active)) * mult;
      default: return 0;
    }
  });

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
                <SortableTh label="Code" column="code" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/discounts" />
                <SortableTh label="Discount" column="discount" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/discounts" />
                <SortableTh label="Window" column="window" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/discounts" />
                <SortableTh label="Usage" column="usage" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/discounts" />
                <SortableTh label="Total given" column="totalGiven" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/discounts" align="right" />
                <SortableTh label="Status" column="status" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/discounts" />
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

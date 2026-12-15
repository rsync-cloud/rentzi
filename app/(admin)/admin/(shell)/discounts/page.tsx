export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { getPromoCodes, isPromoExpired, promoStats } from "@/lib/admin/discounts-data";
import { formatNZD, formatDate } from "@/lib/format";
import { TogglePromoButton } from "@/components/admin/toggle-promo-button";
import { DeletePromoButton } from "@/components/admin/delete-promo-button";
import { SortableTh } from "@/components/admin/sortable-th";

export const metadata = { title: "Discounts" };

export default async function DiscountsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const sort = sp.sort ?? "";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams: Record<string, string | undefined> = {};
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/admin");

  const now = new Date();
  const rawPromos = await getPromoCodes();
  const sorted = [...rawPromos].sort((a, b) => {
    const mult = dir === "asc" ? 1 : -1;
    switch (sort) {
      case "code":
        return a.code.localeCompare(b.code) * mult;
      case "discount":
        return (a.value - b.value) * mult;
      case "window":
        return (
          ((a.startDate ? new Date(a.startDate).getTime() : 0) -
            (b.startDate ? new Date(b.startDate).getTime() : 0)) *
          mult
        );
      case "usage":
        return (promoStats(a).used - promoStats(b).used) * mult;
      case "totalGiven":
        return (promoStats(a).totalDiscount - promoStats(b).totalDiscount) * mult;
      case "status":
        return (Number(a.active) - Number(b.active)) * mult;
      default:
        return 0;
    }
  });

  const currentPromos = sorted.filter((p) => !isPromoExpired(p, now));
  const expiredPromos = sorted.filter((p) => isPromoExpired(p, now));
  const activeCount = rawPromos.filter((p) => p.active && !isPromoExpired(p, now)).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">MARKETING</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Promo codes
          </h1>
          <p className="mt-1 text-sm text-stone">
            {rawPromos.length} total &middot; {activeCount} active &middot; {expiredPromos.length} expired
          </p>
        </div>
        <Link
          href="/admin/discounts/new"
          className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
        >
          + New promo code
        </Link>
      </header>

      {currentPromos.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-12 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">No active or upcoming promo codes</h2>
          <p className="mt-1 text-xs text-stone">
            Create a fixed ($) or percentage (%) promo code, or edit an expired code below to extend its end date.
          </p>
          <Link
            href="/admin/discounts/new"
            className="mt-4 inline-flex rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rust-dark"
          >
            + New promo code
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
              <tr>
                <SortableTh
                  label="Code"
                  column="code"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/discounts"
                />
                <SortableTh
                  label="Discount"
                  column="discount"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/discounts"
                />
                <SortableTh
                  label="Window"
                  column="window"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/discounts"
                />
                <SortableTh
                  label="Usage"
                  column="usage"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/discounts"
                />
                <SortableTh
                  label="Total given"
                  column="totalGiven"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/discounts"
                  align="right"
                />
                <SortableTh
                  label="Status"
                  column="status"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/discounts"
                />
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70">
              {currentPromos.map((p) => {
                const stats = promoStats(p);
                return (
                  <tr key={p.id} className="transition-colors hover:bg-bone/30">
                    <td className="p-3">
                      <Link
                        href={`/admin/discounts/${p.id}`}
                        className="price-mono text-xs font-semibold text-rust hover:underline"
                      >
                        {p.code}
                      </Link>
                    </td>
                    <td className="p-3 text-xs font-semibold text-ink">
                      {p.type === "Percent" ? `${p.value}%` : formatNZD(p.value)}{" "}
                      <span className="ml-1 rounded-full bg-bone px-2 py-0.5 text-[10px] font-medium text-stone">
                        {p.type === "Percent" ? "%" : "$ Fixed"}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-stone">
                      {p.startDate || p.endDate ? (
                        <>
                          {p.startDate ? formatDate(p.startDate) : "any"} &rarr;{" "}
                          {p.endDate ? formatDate(p.endDate) : "any"}
                        </>
                      ) : (
                        "Always"
                      )}
                    </td>
                    <td className="p-3 text-xs text-stone">
                      {stats.used}
                      {p.totalLimit ? ` / ${p.totalLimit}` : ""} used
                      {stats.remaining !== null ? ` (${stats.remaining} left)` : ""}
                    </td>
                    <td className="p-3 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(stats.totalDiscount)}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          p.active
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-fog text-stone"
                        }`}
                      >
                        {p.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/discounts/${p.id}`}
                          className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                        >
                          Edit
                        </Link>
                        <TogglePromoButton promoId={p.id} active={p.active} />
                        <DeletePromoButton promoId={p.id} promoCode={p.code} usedCount={stats.used} compact />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-baseline justify-between">
          <div>
            <p className="eyebrow text-stone">EXPIRED &amp; PAST PROMO CODES</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-ink">
              Old promo history
            </h2>
          </div>
          <span className="rounded-full bg-bone px-3 py-0.5 text-xs font-semibold text-stone">
            {expiredPromos.length} expired
          </span>
        </div>

        {expiredPromos.length === 0 ? (
          <p className="text-xs text-stone">No expired promo codes yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-fog bg-bone/70 text-[11px] font-semibold uppercase tracking-wider text-stone">
                <tr>
                  <th className="p-3">Code</th>
                  <th className="p-3">Discount</th>
                  <th className="p-3">Expired date</th>
                  <th className="p-3">Usage</th>
                  <th className="p-3 text-right">Total given</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fog/70">
                {expiredPromos.map((p) => {
                  const stats = promoStats(p);
                  return (
                    <tr key={p.id} className="text-stone transition-colors hover:bg-bone/30">
                      <td className="p-3">
                        <Link
                          href={`/admin/discounts/${p.id}`}
                          className="price-mono text-xs font-semibold text-ink hover:text-rust hover:underline"
                        >
                          {p.code}
                        </Link>
                      </td>
                      <td className="p-3 text-xs font-semibold text-ink">
                        {p.type === "Percent" ? `${p.value}%` : formatNZD(p.value)}
                      </td>
                      <td className="p-3 text-xs">
                        {p.endDate ? formatDate(p.endDate) : "Expired"}
                      </td>
                      <td className="p-3 text-xs">
                        {stats.used}
                        {p.totalLimit ? ` / ${p.totalLimit}` : ""} used
                      </td>
                      <td className="p-3 text-right price-mono text-xs font-semibold text-ink">
                        {formatNZD(stats.totalDiscount)}
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={`/admin/discounts/${p.id}`}
                            className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                          >
                            Edit
                          </Link>
                          {stats.used === 0 && (
                            <DeletePromoButton promoId={p.id} promoCode={p.code} />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

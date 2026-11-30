import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import {
  getQuotesForAdmin,
  quoteExpiryLabel,
  prettyCategory,
  type QuoteExpiryFilter,
} from "@/lib/admin/quotes-data";
import { formatNZD, formatDate } from "@/lib/format";
import { ResendQuoteButton } from "@/components/admin/resend-quote-button";
import { SortableTh } from "@/components/admin/sortable-th";

export const metadata = { title: "Quotes" };

const TABS: { id: QuoteExpiryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "valid", label: "Valid" },
  { id: "expired", label: "Expired" },
];

const TONE_STYLES: Record<"success" | "warning" | "error" | "info", string> = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  error: "bg-error/10 text-error",
  info: "bg-info/10 text-info",
};

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; expiry?: string; from?: string; to?: string; sort?: string; dir?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const expiryFilter: QuoteExpiryFilter =
    sp.expiry === "valid" || sp.expiry === "expired" ? sp.expiry : "all";

  const sort = sp.sort ?? "";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams = { search: sp.search, expiry: sp.expiry, from: sp.from, to: sp.to };
  const quoteResult = await getQuotesForAdmin({
    search: sp.search,
    expiry: expiryFilter,
    from: sp.from,
    to: sp.to,
  });
  const { total, validCount, expiredCount, convertedCount } = quoteResult;
  const quotes = [...quoteResult.quotes].sort((a, b) => {
    const mult = dir === "asc" ? 1 : -1;
    switch (sort) {
      case "reference": return a.reference.localeCompare(b.reference) * mult;
      case "customer": return a.fullName.localeCompare(b.fullName) * mult;
      case "category": return a.categorySlug.localeCompare(b.categorySlug) * mult;
      case "dates": return (a.days - b.days) * mult;
      case "total": return (a.totalAmount - b.totalAmount) * mult;
      case "created": return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * mult;
      default: return 0;
    }
  });

  const tabCount = (id: QuoteExpiryFilter) =>
    id === "valid" ? validCount : id === "expired" ? expiredCount : total;

  const now = new Date();

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">SALES</p>
          <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Quotes</h1>
          <p className="mt-1 text-sm text-stone">
            {total} total - {validCount} valid - {expiredCount} expired
            {convertedCount > 0 && ` - ${convertedCount} converted`}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap gap-1 text-xs">
        {TABS.map((t) => {
          const active = expiryFilter === t.id;
          const params = new URLSearchParams();
          if (t.id !== "all") params.set("expiry", t.id);
          if (sp.search) params.set("search", sp.search);
          if (sp.from) params.set("from", sp.from);
          if (sp.to) params.set("to", sp.to);
          const href = params.toString() ? `/admin/quotes?${params.toString()}` : "/admin/quotes";
          return (
            <Link
              key={t.id}
              href={href}
              className={`rounded-sm border px-3 py-1.5 ${
                active
                  ? "border-bush bg-bush text-bone"
                  : "border-fog text-stone hover:border-stone"
              }`}
            >
              {t.label} ({tabCount(t.id)})
            </Link>
          );
        })}
      </div>

      <form
        action="/admin/quotes"
        method="GET"
        className="flex flex-wrap items-end gap-3 rounded-sm border border-fog bg-white p-4"
      >
        {expiryFilter !== "all" && <input type="hidden" name="expiry" value={expiryFilter} />}
        <label className="flex-1 min-w-[220px]">
          <span className="mb-1 block text-xs font-medium text-stone">Search</span>
          <input
            type="search"
            name="search"
            defaultValue={sp.search ?? ""}
            placeholder="Reference, name, email, phone"
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium text-stone">From</span>
          <input
            type="date"
            name="from"
            defaultValue={sp.from ?? ""}
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium text-stone">To</span>
          <input
            type="date"
            name="to"
            defaultValue={sp.to ?? ""}
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark"
        >
          Apply
        </button>
        {(sp.search || sp.from || sp.to) && (
          <Link
            href={expiryFilter === "all" ? "/admin/quotes" : `/admin/quotes?expiry=${expiryFilter}`}
            className="rounded-sm border border-fog px-4 py-2 text-sm font-medium text-stone hover:border-stone hover:text-ink"
          >
            Clear
          </Link>
        )}
      </form>

      {quotes.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          No quotes{sp.search ? ` matching "${sp.search}"` : ""}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
              <tr>
                <th className="p-3">Created</th>
                <th className="p-3">Reference</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Category</th>
                <th className="p-3 text-right">Days</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q) => {
                const expiry = quoteExpiryLabel(q.expiresAt, q.status, now);
                return (
                  <tr key={q.id} className="border-t border-fog hover:bg-bone/30">
                    <td className="p-3 text-xs text-stone whitespace-nowrap">
                      {formatDate(q.createdAt)}
                    </td>
                    <td className="p-3">
                      <span className="price-mono text-xs text-ink">{q.reference}</span>
                    </td>
                    <td className="p-3">
                      <p className="text-ink">{q.fullName}</p>
                      {q.email && (
                        <p className="text-xs text-stone">
                          <a href={`mailto:${q.email}`} className="hover:underline">
                            {q.email}
                          </a>
                        </p>
                      )}
                      {q.phone && (
                        <p className="text-xs text-stone">
                          <a
                            href={`tel:${q.phone.replace(/\s/g, "")}`}
                            className="hover:underline"
                          >
                            {q.phone}
                          </a>
                        </p>
                      )}
                    </td>
                    <td className="p-3 text-xs text-ink">{prettyCategory(q.categorySlug)}</td>
                    <td className="p-3 text-right price-mono text-xs">{q.days}</td>
                    <td className="p-3 text-right price-mono text-sm text-ink">
                      {formatNZD(q.totalAmount)}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${TONE_STYLES[expiry.tone]}`}
                      >
                        {expiry.label}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <a
                        href={`/api/quotes/${q.id}/pdf?token=${encodeURIComponent(q.accessToken)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-sm border border-fog px-2.5 py-1 text-xs text-stone hover:border-stone hover:text-ink"
                      >
                        PDF
                      </a>
                      <span className="ml-1.5"><ResendQuoteButton quoteId={q.id} /></span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-stone">
        Showing up to 200 quotes. PDFs are token-gated - the URL contains the quote&apos;s access token.
      </p>
    </div>
  );
}

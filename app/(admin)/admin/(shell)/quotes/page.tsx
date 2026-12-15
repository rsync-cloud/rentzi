export const dynamic = "force-dynamic";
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

export const metadata = { title: "Quotes" };

const TABS: { id: QuoteExpiryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "valid", label: "Valid" },
  { id: "expired", label: "Expired" },
];

const TONE_STYLES: Record<"success" | "warning" | "error" | "info", string> = {
  success: "bg-emerald-100 text-emerald-900",
  warning: "bg-amber-100 text-amber-900",
  error: "bg-rose-100 text-rose-900",
  info: "bg-sky-100 text-sky-900",
};

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    expiry?: string;
    from?: string;
    to?: string;
    sort?: string;
    dir?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const expiryFilter: QuoteExpiryFilter =
    sp.expiry === "valid" || sp.expiry === "expired" ? sp.expiry : "all";

  const sort = sp.sort ?? "";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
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
      case "reference":
        return a.reference.localeCompare(b.reference) * mult;
      case "customer":
        return a.fullName.localeCompare(b.fullName) * mult;
      case "category":
        return a.categorySlug.localeCompare(b.categorySlug) * mult;
      case "dates":
        return (a.days - b.days) * mult;
      case "total":
        return (a.totalAmount - b.totalAmount) * mult;
      case "created":
        return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * mult;
      default:
        return 0;
    }
  });

  const tabCount = (id: QuoteExpiryFilter) =>
    id === "valid" ? validCount : id === "expired" ? expiredCount : total;

  const now = new Date();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">SALES</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Quotes
          </h1>
          <p className="mt-1 text-sm text-stone">
            {total} total &middot; {validCount} valid &middot; {expiredCount} expired
            {convertedCount > 0 && ` · ${convertedCount} converted`}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5 rounded-3xl border border-fog bg-white p-2.5 shadow-xs">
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
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-rust text-white shadow-2xs"
                  : "text-stone hover:bg-bone hover:text-ink"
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
        className="flex flex-wrap items-end gap-3 rounded-3xl border border-fog bg-white p-4 shadow-xs sm:p-5"
      >
        {expiryFilter !== "all" && <input type="hidden" name="expiry" value={expiryFilter} />}
        <label className="min-w-[220px] flex-1">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Search
          </span>
          <input
            type="search"
            name="search"
            defaultValue={sp.search ?? ""}
            placeholder="Reference, name, email, phone"
            className="min-h-[42px] w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <label>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            From
          </span>
          <input
            type="date"
            name="from"
            defaultValue={sp.from ?? ""}
            className="min-h-[42px] rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <label>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            To
          </span>
          <input
            type="date"
            name="to"
            defaultValue={sp.to ?? ""}
            className="min-h-[42px] rounded-xl border border-fog bg-bone/70 px-3.5 py-2 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </label>
        <button
          type="submit"
          className="min-h-[42px] rounded-full bg-rust px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rust-dark"
        >
          Apply
        </button>
        {(sp.search || sp.from || sp.to) && (
          <Link
            href={expiryFilter === "all" ? "/admin/quotes" : `/admin/quotes?expiry=${expiryFilter}`}
            className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white"
          >
            Clear
          </Link>
        )}
      </form>

      {quotes.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">
            No quotes{sp.search ? ` matching "${sp.search}"` : ""}
          </h2>
          <p className="mt-1 text-xs text-stone">
            Try adjusting your search query, date range, or status tab.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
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
            <tbody className="divide-y divide-fog/70">
              {quotes.map((q) => {
                const expiry = quoteExpiryLabel(q.expiresAt, q.status, now);
                return (
                  <tr key={q.id} className="transition-colors hover:bg-bone/30">
                    <td className="whitespace-nowrap p-3 text-xs text-stone">
                      {formatDate(q.createdAt)}
                    </td>
                    <td className="p-3">
                      <span className="price-mono text-xs font-semibold text-ink">
                        {q.reference}
                      </span>
                    </td>
                    <td className="p-3">
                      <p className="font-medium text-ink">{q.fullName}</p>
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
                    <td className="p-3 text-xs font-medium text-ink">
                      {prettyCategory(q.categorySlug)}
                    </td>
                    <td className="price-mono p-3 text-right text-xs">{q.days}</td>
                    <td className="price-mono p-3 text-right text-sm font-semibold text-ink">
                      {formatNZD(q.totalAmount)}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TONE_STYLES[expiry.tone]}`}
                      >
                        {expiry.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/bookings/new?fromQuote=${encodeURIComponent(q.id)}`}
                          className="rounded-full bg-rust px-3 py-1 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
                        >
                          Book
                        </Link>
                        <a
                          href={`/api/quotes/${q.id}/pdf?token=${encodeURIComponent(q.accessToken)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                        >
                          PDF
                        </a>
                        <ResendQuoteButton quoteId={q.id} />
                      </div>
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

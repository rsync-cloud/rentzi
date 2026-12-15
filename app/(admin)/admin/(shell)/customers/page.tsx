export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getCustomersList } from "@/lib/admin/customers-data";
import { formatNZD, formatDate } from "@/lib/format";
import { SortableTh } from "@/components/admin/sortable-th";
import { CustomersFilters } from "@/components/admin/customers-filters";

export const metadata = { title: "Customers" };

const PAGE_SIZE = 50;

function buildPageHref(params: { q?: string; sort?: string; dir?: string; page: number }) {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.sort?.trim()) sp.set("sort", params.sort.trim());
  if (params.dir === "desc") sp.set("dir", "desc");
  if (params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/customers?${qs}` : "/admin/customers";
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; dir?: string; page?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const sort = sp.sort ?? "";
  const dir: "asc" | "desc" = sp.dir === "desc" ? "desc" : "asc";
  const requestedPage = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const sortParams = { q: sp.q };

  const result = await getCustomersList(sp.q, { page: requestedPage, pageSize: PAGE_SIZE });
  const customers = [...result.items].sort((a, b) => {
    const mult = dir === "asc" ? 1 : -1;
    switch (sort) {
      case "name":
        return (a.name ?? "").localeCompare(b.name ?? "") * mult;
      case "email":
        return (a.email ?? "").localeCompare(b.email ?? "") * mult;
      case "phone":
        return (a.phone ?? "").localeCompare(b.phone ?? "") * mult;
      case "country":
        return (a.country ?? "").localeCompare(b.country ?? "") * mult;
      case "bookings":
        return (a.bookingsCount - b.bookingsCount) * mult;
      case "lifetimeValue":
        return (a.lifetimeValue - b.lifetimeValue) * mult;
      case "lastBooking":
        return (
          ((a.lastBookingAt ? new Date(a.lastBookingAt).getTime() : 0) -
            (b.lastBookingAt ? new Date(b.lastBookingAt).getTime() : 0)) *
          mult
        );
      default:
        return 0;
    }
  });

  const startIdx = result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const endIdx = Math.min(result.totalCount, (result.page - 1) * result.pageSize + customers.length);

  const exportHref = sp.q?.trim()
    ? `/api/admin/customers/export?q=${encodeURIComponent(sp.q.trim())}`
    : "/api/admin/customers/export";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">CRM DIRECTORY</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Customers
          </h1>
          <p className="mt-1 text-sm text-stone">
            {result.totalCount} total
            {result.totalCount > 0 ? ` · showing ${startIdx}–${endIdx}` : ""}
          </p>
        </div>

        <a
          href={exportHref}
          className="inline-flex items-center gap-1.5 rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
        >
          Download Excel &darr;
        </a>
      </header>

      <CustomersFilters />

      {customers.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <div className="mx-auto flex max-w-md flex-col items-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-fog bg-bone text-stone">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                />
              </svg>
            </div>
            <h2 className="mt-3.5 font-display text-lg font-semibold text-ink">
              {sp.q ? `No customers matching "${sp.q}"` : "No customers yet"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone">
              {sp.q
                ? "Try searching by another name, email address, phone number, or driver licence."
                : "Customer records appear here automatically once reservations or profiles are created."}
            </p>
            {sp.q && (
              <Link
                href="/admin/customers"
                className="mt-4 rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
              >
                Clear search
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
              <tr>
                <SortableTh
                  label="Name"
                  column="name"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/customers"
                />
                <SortableTh
                  label="Email"
                  column="email"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/customers"
                />
                <SortableTh
                  label="Phone"
                  column="phone"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/customers"
                />
                <SortableTh
                  label="Country"
                  column="country"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/customers"
                />
                <SortableTh
                  label="Bookings"
                  column="bookings"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/customers"
                />
                <SortableTh
                  label="Lifetime value"
                  column="lifetimeValue"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/customers"
                  align="right"
                />
                <SortableTh
                  label="Last booking"
                  column="lastBooking"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/customers"
                />
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70">
              {customers.map((c) => (
                <tr key={c.id} className="transition-colors hover:bg-bone/40">
                  <td className="p-3 font-medium text-ink">{c.name || "-"}</td>
                  <td className="p-3 text-xs text-stone">
                    {c.email ?? <span className="text-stone/60">guest - no account</span>}
                  </td>
                  <td className="p-3 text-xs text-stone">{c.phone}</td>
                  <td className="p-3 text-xs font-medium text-ink">{c.country || "-"}</td>
                  <td className="p-3 text-xs font-medium text-ink">{c.bookingsCount}</td>
                  <td className="p-3 text-right price-mono text-xs font-semibold text-ink">
                    {formatNZD(c.lifetimeValue)}
                  </td>
                  <td className="p-3 text-xs text-stone">
                    {c.lastBookingAt ? formatDate(c.lastBookingAt) : "-"}
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      href={`/admin/customers/${c.id}`}
                      className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-fog bg-white px-5 py-3.5 text-xs shadow-xs">
          <span className="text-stone">
            Page <strong className="font-semibold text-ink">{result.page}</strong> of{" "}
            <strong className="font-semibold text-ink">{result.totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            {result.page > 1 ? (
              <Link
                href={buildPageHref({ q: sp.q, sort, dir, page: result.page - 1 })}
                className="rounded-full border border-fog bg-bone px-3.5 py-1.5 font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
              >
                &larr; Previous
              </Link>
            ) : (
              <span className="rounded-full border border-fog/60 bg-bone/50 px-3.5 py-1.5 font-semibold text-stone/50">
                &larr; Previous
              </span>
            )}
            {result.page < result.totalPages ? (
              <Link
                href={buildPageHref({ q: sp.q, sort, dir, page: result.page + 1 })}
                className="rounded-full border border-fog bg-bone px-3.5 py-1.5 font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
              >
                Next &rarr;
              </Link>
            ) : (
              <span className="rounded-full border border-fog/60 bg-bone/50 px-3.5 py-1.5 font-semibold text-stone/50">
                Next &rarr;
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

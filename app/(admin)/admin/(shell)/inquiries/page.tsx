import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { fmtNZ } from "@/lib/nz-time";
import { InquiryRowControls } from "@/components/admin/inquiry-row-controls";
import { SortableTh } from "@/components/admin/sortable-th";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Inquiries" };

const STATUSES = ["New", "Contacted", "Converted", "Lost"] as const;

const STATUS_HINTS: Record<(typeof STATUSES)[number], string> = {
  New: "Fresh inquiry awaiting first staff outreach or callback.",
  Contacted: "Staff has reached out to the customer and is following up.",
  Converted: "Inquiry turned into a confirmed quote or vehicle booking.",
  Lost: "Customer did not proceed, booked elsewhere, or became unresponsive.",
};

export default async function InquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; sort?: string; dir?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const statusFilter = STATUSES.includes((sp.status ?? "") as (typeof STATUSES)[number])
    ? sp.status!
    : "";
  const sort = sp.sort ?? "createdAt";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams = { status: sp.status };

  const [rawLeads, counts] = await Promise.all([
    prisma.lead.findMany({
      where: statusFilter ? { status: statusFilter } : {},
      orderBy:
        sort === "name"
          ? { fullName: dir }
          : sort === "phone"
            ? { phone: dir }
            : sort === "location"
              ? { location: dir }
              : sort === "status"
                ? { status: dir }
                : { createdAt: dir },
      take: 200,
    }),
    prisma.lead.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const leads = [...rawLeads].sort((a, b) => {
    const mult = dir === "asc" ? 1 : -1;
    if (sort === "need") {
      return a.vehicleNeed.localeCompare(b.vehicleNeed) * mult;
    }
    if (sort === "dates") {
      return (
        ((a.pickupDate ? new Date(a.pickupDate).getTime() : 0) -
          (b.pickupDate ? new Date(b.pickupDate).getTime() : 0)) *
        mult
      );
    }
    return 0;
  });

  const countMap = new Map(counts.map((c) => [c.status, c._count._all]));
  const totalCount = counts.reduce((sum, c) => sum + c._count._all, 0);
  const canWrite = auth.role !== "read_only";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">CRM</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Inquiries
          </h1>
          <p className="mt-1 text-sm text-stone">
            {totalCount} total &middot; {countMap.get("New") ?? 0} new
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-fog bg-white p-2.5 shadow-xs">
        <span className="inline-flex items-center">
          <Link
            href="/admin/inquiries"
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              !statusFilter
                ? "bg-rust text-white shadow-2xs"
                : "text-stone hover:bg-bone hover:text-ink"
            }`}
          >
            All ({totalCount})
          </Link>
          <FieldHint text="View all inquiries across every pipeline stage." />
        </span>
        {STATUSES.map((s) => (
          <span key={s} className="inline-flex items-center">
            <Link
              href={`/admin/inquiries?status=${s}`}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === s
                  ? "bg-rust text-white shadow-2xs"
                  : "text-stone hover:bg-bone hover:text-ink"
              }`}
            >
              {s} ({countMap.get(s) ?? 0})
            </Link>
            <FieldHint text={STATUS_HINTS[s]} />
          </span>
        ))}
      </div>

      {leads.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">
            No inquiries{statusFilter ? ` with status "${statusFilter}"` : ""}
          </h2>
          <p className="mt-1 text-xs text-stone">
            {statusFilter
              ? "Try switching to another status tab or view all inquiries."
              : "Customer inquiries and callback requests will appear here."}
          </p>
          {statusFilter && (
            <Link
              href="/admin/inquiries"
              className="mt-4 inline-flex rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
            >
              Show all inquiries
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
              <tr>
                <SortableTh
                  label="Created"
                  column="created"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/inquiries"
                />
                <SortableTh
                  label="Name / Message"
                  column="name"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/inquiries"
                />
                <SortableTh
                  label="Contact"
                  column="phone"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/inquiries"
                />
                <SortableTh
                  label="Need"
                  column="need"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/inquiries"
                />
                <SortableTh
                  label="Dates"
                  column="dates"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/inquiries"
                />
                <SortableTh
                  label="Location"
                  column="location"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/inquiries"
                />
                <SortableTh
                  label="Status"
                  column="status"
                  currentSort={sort}
                  currentDir={dir}
                  searchParams={sortParams}
                  basePath="/admin/inquiries"
                />
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70">
              {leads.map((l) => (
                <tr key={l.id} className="align-top transition-colors hover:bg-bone/30">
                  <td className="whitespace-nowrap p-3 text-xs text-stone">
                    {fmtNZ(l.createdAt)}
                  </td>
                  <td className="max-w-xs p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{l.fullName}</span>
                      {l.source !== "Inquiry" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            l.source === "Overbook"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-rust/10 text-rust"
                          }`}
                        >
                          {l.source}
                        </span>
                      )}
                    </div>
                    {l.message && (
                      <p
                        className="mt-1 line-clamp-3 whitespace-pre-wrap text-[11px] leading-relaxed text-stone"
                        title={l.message}
                      >
                        {l.message}
                      </p>
                    )}
                  </td>
                  <td className="p-3 text-xs">
                    <a
                      href={`tel:${l.phone.replace(/\s/g, "")}`}
                      className="font-medium text-rust hover:underline"
                    >
                      {l.phone}
                    </a>
                    {l.email && (
                      <p className="mt-0.5 text-stone">
                        <a href={`mailto:${l.email}`} className="hover:underline">
                          {l.email}
                        </a>
                      </p>
                    )}
                  </td>
                  <td className="p-3 text-xs font-medium text-ink">{l.vehicleNeed}</td>
                  <td className="whitespace-nowrap p-3 text-xs text-stone">
                    {l.pickupDate && l.returnDate ? (
                      `${fmtNZ(l.pickupDate)} - ${fmtNZ(l.returnDate)}`
                    ) : (
                      <span className="text-stone/60">-</span>
                    )}
                  </td>
                  <td className="p-3 text-xs text-stone">{l.location}</td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        l.status === "New"
                          ? "bg-amber-100 text-amber-900"
                          : l.status === "Contacted"
                            ? "bg-sky-100 text-sky-900"
                            : l.status === "Converted"
                              ? "bg-emerald-100 text-emerald-900"
                              : "bg-fog text-stone"
                      }`}
                    >
                      {l.status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <InquiryRowControls
                      leadId={l.id}
                      status={l.status}
                      notes={l.notes ?? ""}
                      canWrite={canWrite}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

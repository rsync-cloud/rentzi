import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { fmtNZ } from "@/lib/nz-time";
import { InquiryRowControls } from "@/components/admin/inquiry-row-controls";
import { SortableTh } from "@/components/admin/sortable-th";

export const metadata = { title: "Inquiries" };

const STATUSES = ["New", "Contacted", "Converted", "Lost"] as const;

export default async function InquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; sort?: string; dir?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const statusFilter = STATUSES.includes((sp.status ?? "") as typeof STATUSES[number])
    ? sp.status!
    : "";
  const sort = sp.sort ?? "createdAt";
  const dir: "asc" | "desc" = sp.dir === "asc" ? "asc" : "desc";
  const sortParams = { status: sp.status };

  const [rawLeads, counts] = await Promise.all([
    prisma.lead.findMany({
      where: statusFilter ? { status: statusFilter } : {},
      orderBy:
        sort === "name" ? { fullName: dir }
        : sort === "phone" ? { phone: dir }
        : sort === "location" ? { location: dir }
        : sort === "status" ? { status: dir }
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
      return ((a.pickupDate ? new Date(a.pickupDate).getTime() : 0) - (b.pickupDate ? new Date(b.pickupDate).getTime() : 0)) * mult;
    }
    return 0;
  });

  const countMap = new Map(counts.map((c) => [c.status, c._count._all]));
  const totalCount = counts.reduce((sum, c) => sum + c._count._all, 0);
  const canWrite = auth.role !== "read_only";

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">CRM</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Inquiries</h1>
        <p className="mt-1 text-sm text-stone">
          {totalCount} total - {countMap.get("New") ?? 0} new
        </p>
      </header>

      <div className="flex flex-wrap gap-1 text-xs">
        <Link href="/admin/inquiries" className={`rounded-sm border px-3 py-1.5 ${!statusFilter ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"}`}>
          All ({totalCount})
        </Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/inquiries?status=${s}`} className={`rounded-sm border px-3 py-1.5 ${statusFilter === s ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"}`}>
            {s} ({countMap.get(s) ?? 0})
          </Link>
        ))}
      </div>

      {leads.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          No inquiries{statusFilter ? ` with status "${statusFilter}"` : ""}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
              <tr>
                <SortableTh label="Created" column="created" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/inquiries" />
                <SortableTh label="Name / Message" column="name" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/inquiries" />
                <SortableTh label="Contact" column="phone" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/inquiries" />
                <SortableTh label="Need" column="need" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/inquiries" />
                <SortableTh label="Dates" column="dates" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/inquiries" />
                <SortableTh label="Location" column="location" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/inquiries" />
                <SortableTh label="Status" column="status" currentSort={sort} currentDir={dir} searchParams={sortParams} basePath="/admin/inquiries" />
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} className="border-t border-fog align-top hover:bg-bone/30">
                  <td className="p-3 text-xs text-stone whitespace-nowrap">
                    {fmtNZ(l.createdAt)}
                  </td>
                  <td className="p-3 max-w-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{l.fullName}</span>
                      {l.source !== "Inquiry" && (
                        <span className={`rounded-sm px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide ${
                          l.source === "Overbook"
                            ? "bg-warning/10 text-warning"
                            : "bg-rust/10 text-rust"
                        }`}>
                          {l.source}
                        </span>
                      )}
                    </div>
                    {l.message && (
                      <p
                        className="mt-1 text-[11px] leading-relaxed text-stone whitespace-pre-wrap line-clamp-3"
                        title={l.message}
                      >
                        {l.message}
                      </p>
                    )}
                  </td>
                  <td className="p-3 text-xs">
                    <a href={`tel:${l.phone.replace(/\s/g, "")}`} className="text-rust hover:underline">
                      {l.phone}
                    </a>
                    {l.email && (
                      <p className="text-stone">
                        <a href={`mailto:${l.email}`} className="hover:underline">
                          {l.email}
                        </a>
                      </p>
                    )}
                  </td>
                  <td className="p-3 text-xs text-ink">{l.vehicleNeed}</td>
                  <td className="p-3 text-xs text-stone whitespace-nowrap">
                    {l.pickupDate && l.returnDate ? (
                      `${fmtNZ(l.pickupDate)} - ${fmtNZ(l.returnDate)}`
                    ) : (
                      <span className="text-stone/60">-</span>
                    )}
                  </td>
                  <td className="p-3 text-xs text-stone">{l.location}</td>
                  <td className="p-3">
                    <span className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                      l.status === "New" ? "bg-warning/10 text-warning"
                      : l.status === "Contacted" ? "bg-info/10 text-info"
                      : l.status === "Converted" ? "bg-success/10 text-success"
                      : "bg-fog text-stone"
                    }`}>{l.status}</span>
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

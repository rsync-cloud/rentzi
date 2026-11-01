import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getReviewsForModeration, type ReviewStatus } from "@/lib/admin/reviews-data";
import { formatDate } from "@/lib/format";
import { ReviewRowControls } from "@/components/admin/review-row-controls";

export const metadata = { title: "Reviews" };

const TABS: { id: ReviewStatus | ""; label: string }[] = [
  { id: "", label: "All" },
  { id: "Pending", label: "Pending" },
  { id: "Approved", label: "Approved" },
  { id: "Rejected", label: "Rejected" },
];

const STATUS_STYLES: Record<string, string> = {
  Pending: "bg-warning/10 text-warning",
  Approved: "bg-success/10 text-success",
  Rejected: "bg-error/10 text-error",
};

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const statusFilter: ReviewStatus | "" = ["Pending", "Approved", "Rejected"].includes(sp.status ?? "")
    ? (sp.status as ReviewStatus)
    : "";

  const { reviews, counts } = await getReviewsForModeration(statusFilter || undefined);
  const canWrite = auth.role !== "read_only";

  const tabCount = (id: ReviewStatus | "") => {
    if (id === "") return counts.all;
    if (id === "Pending") return counts.pending;
    if (id === "Approved") return counts.approved;
    return counts.rejected;
  };

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">REPUTATION</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Reviews</h1>
        <p className="mt-1 text-sm text-stone">
          {counts.all} total · {counts.pending} pending · {counts.approved} approved · {counts.rejected} rejected
        </p>
      </header>

      <div className="flex flex-wrap gap-1 text-xs">
        {TABS.map((t) => {
          const active = statusFilter === t.id;
          const href = t.id ? `/admin/reviews?status=${t.id}` : "/admin/reviews";
          return (
            <Link
              key={t.id || "all"}
              href={href}
              className={`rounded-sm border px-3 py-1.5 ${
                active ? "border-bush bg-bush text-bone" : "border-fog text-stone hover:border-stone"
              }`}
            >
              {t.label} ({tabCount(t.id)})
            </Link>
          );
        })}
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          No reviews{statusFilter ? ` with status "${statusFilter}"` : ""}.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <article key={r.id} className="rounded-sm border border-fog bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-rust">
                    {"★".repeat(r.rating)}
                    {"☆".repeat(5 - r.rating)}
                    <span className={`ml-2 rounded-sm px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${STATUS_STYLES[r.status] ?? ""}`}>
                      {r.status}
                    </span>
                  </p>
                  <h3 className="mt-1 text-base font-medium text-ink">{r.title ?? "(no title)"}</h3>
                  <p className="mt-1 text-xs text-stone">
                    {r.customer.firstName} {r.customer.lastName}
                    {r.vehicle && ` · ${r.vehicle.make} ${r.vehicle.model} (${r.vehicle.rego})`}
                    {" · "}
                    {formatDate(r.createdAt)}
                  </p>
                </div>
                <ReviewRowControls
                  reviewId={r.id}
                  status={r.status}
                  adminResponse={r.adminResponse}
                  canWrite={canWrite}
                />
              </div>
              {r.body && <p className="mt-3 whitespace-pre-wrap text-sm text-stone">{r.body}</p>}
              {r.adminResponse && (
                <div className="mt-3 rounded-sm border-l-2 border-rust bg-bone p-3 text-sm">
                  <p className="eyebrow mb-1">FERNDRIVE RESPONSE</p>
                  <p className="whitespace-pre-wrap text-ink">{r.adminResponse}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

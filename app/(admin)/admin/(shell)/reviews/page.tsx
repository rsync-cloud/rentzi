export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getReviewsForModeration, type ReviewStatus } from "@/lib/admin/reviews-data";
import { formatDate } from "@/lib/format";
import { ReviewRowControls } from "@/components/admin/review-row-controls";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Reviews" };

const TABS: { id: ReviewStatus | ""; label: string; hint: string }[] = [
  { id: "", label: "All", hint: "View every customer review across all moderation states." },
  {
    id: "Pending",
    label: "Pending",
    hint: "Newly submitted reviews awaiting staff approval or rejection.",
  },
  {
    id: "Approved",
    label: "Approved",
    hint: "Published reviews visible on the public customer site.",
  },
  {
    id: "Rejected",
    label: "Rejected",
    hint: "Hidden reviews that will not appear publicly.",
  },
];

const STATUS_STYLES: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-900",
  Approved: "bg-emerald-100 text-emerald-900",
  Rejected: "bg-rose-100 text-rose-900",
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
    <div className="space-y-6">
      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">REPUTATION</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          Reviews
        </h1>
        <p className="mt-1 text-sm text-stone">
          {counts.all} total &middot; {counts.pending} pending &middot; {counts.approved} approved &middot;{" "}
          {counts.rejected} rejected
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-fog bg-white p-2.5 shadow-xs">
        {TABS.map((t) => {
          const active = statusFilter === t.id;
          const href = t.id ? `/admin/reviews?status=${t.id}` : "/admin/reviews";
          return (
            <span key={t.id || "all"} className="inline-flex items-center">
              <Link
                href={href}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-rust text-white shadow-2xs"
                    : "text-stone hover:bg-bone hover:text-ink"
                }`}
              >
                {t.label} ({tabCount(t.id)})
              </Link>
              <FieldHint text={t.hint} />
            </span>
          );
        })}
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">
            No reviews{statusFilter ? ` with status "${statusFilter}"` : ""}
          </h2>
          <p className="mt-1 text-xs text-stone">
            {statusFilter
              ? "Switch tabs to inspect reviews in other moderation states."
              : "Customer rental reviews will appear here for moderation."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <article
              key={r.id}
              className="rounded-3xl border border-fog bg-white p-5 shadow-xs transition-colors hover:bg-bone/20 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-sm tracking-tight text-rust"
                      aria-label={`${r.rating} out of 5 stars`}
                    >
                      {"★".repeat(r.rating)}
                      {"☆".repeat(5 - r.rating)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        STATUS_STYLES[r.status] ?? "bg-fog text-stone"
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-display text-lg font-semibold text-ink">
                    {r.title ?? "(no title)"}
                  </h2>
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
              {r.body && (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-stone">
                  {r.body}
                </p>
              )}
              {r.adminResponse && (
                <div className="mt-4 rounded-2xl border-l-4 border-rust bg-bone/80 p-4 text-sm">
                  <p className="eyebrow mb-1 text-rust">RENTZI RESPONSE</p>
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

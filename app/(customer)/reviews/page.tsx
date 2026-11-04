import Link from "next/link";
import { getApprovedReviews } from "@/lib/data";
import { FadeIn } from "@/components/motion/fade-in";
import { formatDate } from "@/lib/format";

export const metadata = {
  title: "Customer reviews",
  description:
    "Real, verified reviews from customers who rented from FernDrive in Auckland and Hamilton.",
  alternates: { canonical: "/reviews" },
};

export default async function ReviewsPage() {
  const reviews = await getApprovedReviews(100);

  const count = reviews.length;
  const avgRating = count > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0;

  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
  }));

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <header className="mb-10">
        <p className="eyebrow">REVIEWS</p>
        <h1 className="mt-3 text-ink">What our customers say.</h1>
        <p className="mt-3 max-w-xl text-stone">
          Verified reviews from people who rented from us in Auckland and Hamilton.
        </p>
      </header>

      {count === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-10 text-center">
          <p className="text-ink">No reviews yet.</p>
          <p className="mt-2 text-sm text-stone">Be the first to share your experience.</p>
          <Link
            href="/fleet"
            className="mt-6 inline-block rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
          >
            Browse the fleet
          </Link>
        </div>
      ) : (
        <>
          <section className="mb-12 grid gap-6 rounded-sm border border-fog bg-white p-6 md:grid-cols-[auto_1fr] md:gap-12 md:p-8">
            <div className="text-center md:text-left">
              <p className="price-mono text-5xl text-ink">{avgRating.toFixed(1)}</p>
              <p className="mt-2 text-base text-rust">
                {"\u2605".repeat(Math.round(avgRating))}
                {"\u2606".repeat(5 - Math.round(avgRating))}
              </p>
              <p className="mt-1 text-xs text-stone">
                {count} review{count === 1 ? "" : "s"}
              </p>
            </div>
            <div className="space-y-1.5">
              {distribution.map(({ star, count: c }) => {
                const pct = (c / count) * 100;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-12 text-right text-stone">{star} star</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-fog/50">
                      <div className="h-full bg-rust" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right text-stone">{c}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-2">
            {reviews.map((r, i) => (
              <FadeIn key={r.id} delay={Math.min(i, 5) * 0.05}>
                <article className="h-full rounded-sm border border-fog bg-white p-6">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm text-rust">
                      {"\u2605".repeat(r.rating)}
                      {"\u2606".repeat(5 - r.rating)}
                    </p>
                    <span className="shrink-0 text-[10px] uppercase tracking-wide text-stone">
                      {formatDate(r.createdAt)}
                    </span>
                  </div>
                  {r.title && (
                    <h2 className="mt-2 font-display text-lg text-ink">{r.title}</h2>
                  )}
                  {r.body && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-stone">
                      {r.body}
                    </p>
                  )}
                  <footer className="mt-4 flex flex-wrap items-center gap-2 border-t border-fog/60 pt-3 text-xs text-stone">
                    <span className="font-medium text-ink">
                      {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                    </span>
                    {r.vehicle && (
                      <>
                        <span aria-hidden="true">-</span>
                        {r.vehicle.slug && r.vehicle.category?.slug ? (
                          <Link
                            href={`/fleet/${r.vehicle.category.slug}/${r.vehicle.slug}`}
                            className="hover:text-rust hover:underline"
                          >
                            {r.vehicle.make} {r.vehicle.model}
                          </Link>
                        ) : (
                          <span>
                            {r.vehicle.make} {r.vehicle.model}
                          </span>
                        )}
                      </>
                    )}
                  </footer>
                  {r.adminResponse && (
                    <div className="mt-4 rounded-sm border-l-2 border-rust bg-bone/60 p-3">
                      <p className="text-[10px] uppercase tracking-wide text-stone">
                        FernDrive response
                      </p>
                      <p className="mt-1 text-xs text-ink">{r.adminResponse}</p>
                    </div>
                  )}
                </article>
              </FadeIn>
            ))}
          </section>

          <section className="mt-16 rounded-sm border border-fog bg-bush p-8 text-bone dark:bg-white dark:text-ink md:p-12">
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em]">
              RENTED WITH US?
            </p>
            <h2 className="mt-3 max-w-2xl">
              Share your experience with future customers.
            </h2>
            <p className="mt-3 max-w-xl text-bone/90 dark:text-ink/80">
              Check your email for the review link after your rental is returned,
              or find it in your booking.
            </p>
            <Link
              href="/fleet"
              className="mt-6 inline-flex items-center gap-2 rounded-sm bg-bone px-6 py-3.5 text-sm font-semibold text-bush transition-opacity duration-200 hover:opacity-90 dark:bg-ink dark:text-bone"
            >
              Browse the fleet
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </section>
        </>
      )}
    </div>
  );
}

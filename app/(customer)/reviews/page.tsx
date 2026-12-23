export const dynamic = "force-dynamic";
import Link from "next/link";
import { getApprovedReviews } from "@/lib/data";
import { FadeIn } from "@/components/motion/fade-in";
import { formatDate } from "@/lib/format";

export const metadata = {
  title: "Customer reviews",
  description:
    "Real, verified reviews from customers who rented from Rentzi in Auckland and Hamilton.",
  alternates: { canonical: "/reviews" },
};

export default async function ReviewsPage() {
  const reviews = await getApprovedReviews(100);

  const count = reviews.length;
  const avgRating =
    count > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0;

  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
  }));

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="mb-10">
        <p className="eyebrow">REVIEWS</p>
        <h1 className="mt-2 text-ink">Real Trips, Real People, Real Stories</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone md:text-base">
          Verified reviews from people who rented from us.
        </p>
      </header>

      {count === 0 ? (
        <div className="rounded-2xl border border-fog bg-white p-10 text-center shadow-2xs">
          <p className="text-base font-semibold text-ink">No reviews yet.</p>
          <p className="mt-2 text-sm text-stone">
            Be the first to share your experience.
          </p>
          <Link
            href="/fleet"
            className="mt-6 inline-block rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark"
          >
            Browse the fleet
          </Link>
        </div>
      ) : (
        <>
          <section className="mb-10 grid gap-6 rounded-2xl border border-fog bg-white p-6 shadow-2xs md:grid-cols-[auto_1fr] md:gap-12 md:p-8">
            <div className="text-center md:text-left">
              <p className="price-mono text-5xl font-semibold text-ink">
                {avgRating.toFixed(1)}
              </p>
              <p className="mt-2 text-base text-rust">
                {"\u2605".repeat(Math.round(avgRating))}
                {"\u2606".repeat(5 - Math.round(avgRating))}
              </p>
              <p className="mt-1 text-xs font-medium text-stone">
                {count} review{count === 1 ? "" : "s"}
              </p>
            </div>
            <div className="space-y-2">
              {distribution.map(({ star, count: c }) => {
                const pct = (c / count) * 100;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-12 text-right font-medium text-stone">
                      {star} star
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-bone">
                      <div
                        className="h-full rounded-full bg-rust"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="price-mono w-8 text-right text-stone">
                      {c}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-2">
            {reviews.map((r, i) => (
              <FadeIn key={r.id} delay={Math.min(i, 5) * 0.05}>
                <article className="flex h-full flex-col justify-between rounded-2xl border border-fog bg-white p-6 shadow-2xs transition-shadow hover:shadow-sm">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-rust">
                        {"\u2605".repeat(r.rating)}
                        {"\u2606".repeat(5 - r.rating)}
                      </p>
                      <span className="shrink-0 text-[11px] font-medium text-stone">
                        {formatDate(r.createdAt)}
                      </span>
                    </div>
                    {r.title && (
                      <h2 className="mt-2.5 font-display text-lg font-semibold text-ink">
                        {r.title}
                      </h2>
                    )}
                    {r.body && (
                      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-stone">
                        {r.body}
                      </p>
                    )}
                  </div>

                  <div>
                    <footer className="mt-5 flex flex-wrap items-center gap-2 border-t border-fog pt-3.5 text-xs text-stone">
                      <span className="font-semibold text-ink">
                        {r.customer.firstName} {r.customer.lastName?.[0] ?? ""}.
                      </span>
                      {r.vehicle && (
                        <>
                          <span aria-hidden="true">-</span>
                          {r.vehicle.slug && r.vehicle.category?.slug ? (
                            <Link
                              href={`/fleet/${r.vehicle.category.slug}/${r.vehicle.slug}`}
                              className="font-medium text-rust hover:underline"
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
                      <div className="mt-3.5 rounded-xl border-l-2 border-rust bg-bone/70 p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                          Rentzi response
                        </p>
                        <p className="mt-1 text-xs text-ink">{r.adminResponse}</p>
                      </div>
                    )}
                  </div>
                </article>
              </FadeIn>
            ))}
          </section>

          <section className="mt-14 overflow-hidden rounded-[28px] bg-gradient-to-r from-[#0B3048] via-[#0C3C57] to-[#0E5468] p-8 text-white shadow-xl md:p-10">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#B9F12F]">
              RENTED WITH US?
            </p>
            <h2 className="mt-2 max-w-2xl text-2xl font-extrabold leading-tight text-white md:text-3xl">
              Share your experience with future customers.
            </h2>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-200 md:text-base">
              Check your email for the review link after your rental is returned,
              or find it in your booking.
            </p>
            <Link
              href="/about-us"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B9F12F] px-6 py-3 text-sm font-bold text-[#0B3048] shadow-md transition-opacity duration-200 hover:opacity-90"
            >
              Learn More About Rentzi
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </section>
        </>
      )}
    </div>
  );
}

export function TrustBadges({
  freeCancelHours,
  reviewStats,
  embedded = false,
}: {
  freeCancelHours: number | null;
  reviewStats?: { avg: number; count: number };
  embedded?: boolean;
}) {
  const count = reviewStats?.count ?? 0;
  const avg = reviewStats?.avg ?? 0;
  const hasReviews = count > 0;

  const badges = [
    {
      id: "cancel",
      label: "Free cancellation",
      sub:
        freeCancelHours !== null
          ? `Up to ${freeCancelHours}h before pickup`
          : "Flexible policy terms",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 text-bush" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      id: "fees",
      label: "No hidden fees",
      sub: "15% GST included upfront",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 text-bush" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      id: "nz",
      label: "NZ owned & operated",
      sub: "Auckland & Hamilton branches",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 text-bush" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
        </svg>
      ),
    },
    {
      id: "reviews",
      isReview: true,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 text-bush" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
        </svg>
      ),
    },
  ];

  const grid = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {badges.map((b) => (
        <div
          key={b.id}
          className="flex items-start gap-3.5 rounded-xl border border-fog bg-bone/70 p-4"
        >
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-bush/20 bg-bush/10">
            {b.icon}
          </div>
          <div>
            {b.isReview ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink">
                  <span className="text-bush" aria-hidden="true">★★★★★</span>{" "}
                  <strong className="font-bold text-ink">
                    {hasReviews ? `${avg.toFixed(1)}/5` : "0.0/5"}
                  </strong>
                </p>
                <p className="mt-0.5 text-xs text-stone">
                  from {count} verified driver{count === 1 ? "" : "s"}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink">
                  {b.label}
                </p>
                <p className="mt-0.5 text-xs text-stone">{b.sub}</p>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  if (embedded) {
    return grid;
  }

  return (
    <section className="border-b border-fog bg-white">
      <div className="mx-auto max-w-[1200px] px-4 py-8 md:px-6">{grid}</div>
    </section>
  );
}

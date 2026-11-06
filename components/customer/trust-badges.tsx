export function TrustBadges({ freeCancelHours }: { freeCancelHours: number | null }) {
  const badges = [
    {
      label: "FREE CANCELLATION",
      sub: freeCancelHours !== null
        ? `Up to ${freeCancelHours}h before pickup`
        : "See our policy for details",
    },
    { label: "NO HIDDEN FEES", sub: "GST included, always" },
    { label: "NZ OWNED & OPERATED", sub: "Auckland & Hamilton" },
    { label: "LOCAL SUPPORT", sub: "Real people, real answers" },
  ];

  return (
    <section className="border-b border-fog bg-bone">
      <div className="mx-auto grid max-w-[1200px] grid-cols-2 md:grid-cols-4 md:px-6">
        {badges.map((b, i) => (
          <div
            key={b.label}
            className={[
              "flex flex-col border-fog px-6 py-8",
              i > 0 ? "md:border-l" : "",
              i >= 2 ? "border-t md:border-t-0" : "",
              i % 2 === 1 ? "border-l md:border-l" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4 text-bush"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-bush">
              {b.label}
            </p>
            <p className="mt-1 text-xs text-stone">{b.sub}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

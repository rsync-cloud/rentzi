export function TrustBadges({ freeCancelHours }: { freeCancelHours: number | null }) {
  const badges = [
    {
      label: "Free cancellation",
      sub: freeCancelHours !== null
        ? `Up to ${freeCancelHours}h before pickup`
        : "Flexible policy terms",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 text-bush" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "No hidden fees",
      sub: "15% GST included upfront",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 text-bush" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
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
      label: "Local NZ support",
      sub: "Real people, quick callbacks",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 text-bush" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
        </svg>
      ),
    },
  ];

  return (
    <section className="border-b border-fog bg-bone">
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-3 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4 md:px-6">
        {badges.map((b) => (
          <div
            key={b.label}
            className="flex items-start gap-3.5 rounded-xl border border-fog/80 bg-white/80 p-4 backdrop-blur-xs"
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-bush/20 bg-bush/10">
              {b.icon}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink">
                {b.label}
              </p>
              <p className="mt-0.5 text-xs text-stone">{b.sub}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

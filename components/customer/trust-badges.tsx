const badges = [
  { label: "FREE CANCELLATION", sub: "up to 48h before" },
  { label: "NO HIDDEN FEES", sub: "what you see is what you pay" },
  { label: "NZ OWNED", sub: "Auckland & Hamilton" },
  { label: "24/7 SUPPORT", sub: "call, text, or email" },
];

export function TrustBadges() {
  return (
    <section className="border-b border-fog bg-bone">
      <div className="mx-auto grid max-w-[1200px] gap-6 px-4 py-10 md:grid-cols-4 md:px-6">
        {badges.map((b) => (
          <div key={b.label} className="flex flex-col items-center justify-center rounded-sm border border-dashed border-fog px-4 py-6 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bush">{b.label}</p>
            <p className="mt-1 text-xs text-stone">{b.sub}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

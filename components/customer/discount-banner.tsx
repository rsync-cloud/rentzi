import { getActiveOffers } from "@/lib/discounts";
import { HomeOffersStrip } from "@/components/customer/home-offers-strip";

export async function DiscountBanner({ context = "search" }: { context?: "search" | "home" }) {
  const offers = await getActiveOffers();
  if (offers.length === 0) return null;

  if (context === "home") {
    return <HomeOffersStrip offers={offers} />;
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#0B3048]/15 bg-[#0B3048] px-4 py-3.5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between md:px-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#B9F12F] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0B3048]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#0B3048]" aria-hidden="true" />
          Auto-applied deals
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {offers.map((offer) => {
          const label =
            offer.type === "Percent"
              ? `${offer.value}% OFF`
              : `$${(offer.value / 100).toFixed(0)} OFF`;
          const desc =
            offer.kind === "EarlyBird"
              ? `book ${offer.threshold} in advance`
              : offer.kind === "LastMinute"
                ? `book ${offer.threshold}`
                : offer.kind === "Length"
                  ? `rent ${offer.threshold} or longer`
                  : offer.scope === "pickup"
                    ? `pick-up ${offer.dateLabel ?? offer.threshold}`
                    : offer.scope === "return"
                      ? `return ${offer.dateLabel ?? offer.threshold}`
                      : offer.scope
                        ? `pick-up & return ${offer.dateLabel ?? offer.threshold}`
                        : offer.dateLabel ?? offer.threshold;
          return (
            <div
              key={offer.kind}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#09283D] px-3 py-1.5 text-xs text-white"
            >
              <span className="price-mono rounded-md bg-[#B9F12F] px-2 py-0.5 text-[11px] font-bold text-[#0B3048]">
                {label}
              </span>
              <span className="font-semibold text-slate-100">{desc}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
export const metadata = { title: "Terms" };

const sections = [
  {
    num: "01",
    title: "Booking, extensions, and early returns",
    body: "A booking is confirmed when full payment is received and a booking reference has been issued by email. The vehicle category is guaranteed; the specific vehicle may be substituted with one of equal or higher spec. We do not offer refunds for early vehicle returns. Extensions to your hire are subject to vehicle availability and the extension will be at the daily rate at the time of the extension.",
  },
  {
    num: "02",
    title: "Driver requirements",
    body: "All listed drivers must be at least 20 years old, hold a full current driver licence (with an accredited English translation or International Driving Permit if not in English), and present their physical licence and valid identification at pickup. Rentzi reserves the right to refuse vehicle handover if age or licence requirements are not met at pickup.",
  },
  {
    num: "03",
    title: "Insurance and excess",
    body: "All rentals include third-party cover. Additional cover is available under three tiers; excess and bond amounts vary by tier and are shown at booking. Insurance is void where the driver is under the influence, driving on unsealed roads not permitted under the agreement, or using the vehicle for an unapproved purpose.",
  },
  {
    num: "04",
    title: "Use of vehicle",
    body: "The vehicle must not be used for hire or reward, for racing, for towing (unless specified), or driven by anyone other than the listed drivers. Smoking and pets are prohibited in all vehicles.",
  },
  {
    num: "05",
    title: "Fuel and cleaning",
    body: "Vehicles are supplied with a full tank and must be returned full. Refuelling charges, where required, are at the posted rate plus a $25 administration fee. Cleaning charges apply where a vehicle is returned in a condition beyond normal use.",
  },
  {
    num: "06",
    title: "Liability",
    body: "Rentzi Limited's liability is limited to the replacement cost of the rental and any excess set out in the insurance tier chosen at booking. Nothing in these terms limits rights under the Consumer Guarantees Act 1993 or the Fair Trading Act 1986.",
  },
  {
    num: "07",
    title: "Governing law",
    body: "These terms are governed by New Zealand law. Disputes will be heard in the New Zealand courts.",
  },
];

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-[960px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-8">
        <p className="eyebrow">TERMS</p>
        <h1 className="mt-2 text-ink">Terms of rental.</h1>
        <p className="mt-2 text-xs font-medium text-stone">
          Last updated: 30 November 2026. All prices in NZD, GST inclusive.
        </p>
      </header>

      <div className="mt-8 space-y-4">
        {sections.map((s) => (
          <section
            key={s.num}
            className="rounded-2xl border border-fog bg-white p-6 shadow-2xs"
          >
            <span className="price-mono text-xs font-semibold text-rust">
              {s.num}
            </span>
            <h2 className="mt-1 text-lg font-semibold text-ink">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone">{s.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}

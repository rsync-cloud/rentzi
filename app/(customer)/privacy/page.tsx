export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy" };

const sections = [
  {
    num: "01",
    title: "What we collect",
    body: "To hire a vehicle we collect: your name, contact details, date of birth, driver licence details (number, country, class, expiry, and images of the front and back), and the address you provide at booking. Payment card details are handled by Stripe and never stored on our servers.",
  },
  {
    num: "02",
    title: "Why we collect it",
    body: "To confirm your booking, verify your identity and licence at pickup, comply with New Zealand law, and contact you about your rental.",
  },
  {
    num: "03",
    title: "How we store it",
    body: "Data is stored in encrypted form in our Postgres database hosted by Supabase. Driver licence images are stored in encrypted object storage with signed-URL access only.",
  },
  {
    num: "04",
    title: "How long we keep it",
    body: "Financial records are kept for seven years as required by the Tax Administration Act 1994. Other personal information is deleted on request, unless we need it for a legal obligation or a current dispute.",
  },
  {
    num: "05",
    title: "Your rights",
    body: 'Under the Privacy Act 2020 you have the right to access the personal information we hold about you, request a correction, or request deletion. Email privacy@rentzi.co.nz with the subject line "Privacy request".',
  },
  {
    num: "06",
    title: "Cookies",
    body: "We use essential cookies for signing you in, and analytics cookies only with your consent. You can change your preference at any time.",
  },
];

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-[960px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-8">
        <p className="eyebrow">PRIVACY</p>
        <h1 className="mt-2 text-ink">Privacy policy.</h1>
        <p className="mt-2 text-xs font-medium text-stone">
          Last updated: 21 October 2026. Aligned with the New Zealand Privacy Act 2020.
        </p>
      </header>

      <div className="mt-8 space-y-4">
        {sections.map((s) => (
          <section
            key={s.num}
            className="rounded-2xl border border-fog bg-white p-6 shadow-2xs"
          >
            <span className="price-mono text-xs font-semibold text-bush">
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

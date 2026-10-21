export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-[900px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">PRIVACY</p>
      <h1 className="mt-3 text-ink">Privacy policy.</h1>
      <p className="mt-2 text-sm text-stone">Last updated: 21 October 2026.</p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-stone">
        <section>
          <h2 className="text-xl text-ink">What we collect</h2>
          <p className="mt-2">
            To hire a vehicle we collect: your name, contact details, date of
            birth, driver licence details (number, country, class, expiry,
            and images of the front and back), and the address you provide at
            booking. Payment card details are handled by Stripe and never stored
            on our servers.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">Why we collect it</h2>
          <p className="mt-2">
            To confirm your booking, verify your identity and licence at pickup,
            comply with New Zealand law, and contact you about your rental.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">How we store it</h2>
          <p className="mt-2">
            Data is stored in encrypted form in our Postgres database hosted by
            Supabase. Driver licence images are stored in encrypted object
            storage with signed-URL access only.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">How long we keep it</h2>
          <p className="mt-2">
            Financial records are kept for seven years as required by the
            Tax Administration Act 1994. Other personal information is deleted
            on request, unless we need it for a legal obligation or a current
            dispute.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">Your rights</h2>
          <p className="mt-2">
            Under the Privacy Act 2020 you have the right to access the personal
            information we hold about you, request a correction, or request
            deletion. Email privacy@ferndrive.co.nz with the subject line
            &ldquo;Privacy request&rdquo;.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">Cookies</h2>
          <p className="mt-2">
            We use essential cookies for signing you in, and analytics cookies
            only with your consent. You can change your preference at any time.
          </p>
        </section>
      </div>
    </article>
  );
}

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-[900px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">TERMS</p>
      <h1 className="mt-3 text-ink">Terms of rental.</h1>
      <p className="mt-2 text-sm text-stone">Last updated: 30 November 2026.</p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-stone">
        <section>
          <h2 className="text-xl text-ink">1. Booking and payment</h2>
          <p className="mt-2">
            A booking is confirmed when full payment is received and a booking
            reference has been issued by email. The vehicle category is guaranteed;
            the specific vehicle may be substituted with one of equal or higher spec.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">2. Driver requirements</h2>
          <p className="mt-2">
            All listed drivers must be at least 20 years old, hold a full current
            driver licence (with an accredited English translation or International
            Driving Permit if not in English), and present their physical licence
            and valid identification at pickup. FernDrive reserves the right to
            refuse vehicle handover if age or licence requirements are not met at
            pickup.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">3. Insurance and excess</h2>
          <p className="mt-2">
            All rentals include third-party cover. Additional cover is available
            under three tiers; excess and bond amounts vary by tier and are shown
            at booking. Insurance is void where the driver is under the influence,
            driving on unsealed roads not permitted under the agreement, or using
            the vehicle for an unapproved purpose.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">4. Use of vehicle</h2>
          <p className="mt-2">
            The vehicle must not be used for hire or reward, for racing, for
            towing (unless specified), or driven by anyone other than the listed
            drivers. Smoking and pets are prohibited in all vehicles.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">5. Fuel and cleaning</h2>
          <p className="mt-2">
            Vehicles are supplied with a full tank and must be returned full.
            Refuelling charges, where required, are at the posted rate plus a
            $25 administration fee. Cleaning charges apply where a vehicle is
            returned in a condition beyond normal use.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">6. Liability</h2>
          <p className="mt-2">
            FernDrive Limited&rsquo;s liability is limited to the replacement cost
            of the rental and any excess set out in the insurance tier chosen at
            booking. Nothing in these terms limits rights under the Consumer
            Guarantees Act 1993 or the Fair Trading Act 1986.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-ink">7. Governing law</h2>
          <p className="mt-2">
            These terms are governed by New Zealand law. Disputes will be heard
            in the New Zealand courts.
          </p>
        </section>
      </div>
    </article>
  );
}

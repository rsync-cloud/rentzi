import Link from "next/link";
import { getInsuranceTiers } from "@/lib/data";
import { formatNZD } from "@/lib/format";

export const metadata = { title: "Insurance" };

export default async function InsurancePage() {
  const tiers = await getInsuranceTiers();

  return (
    <article className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <div>
        <p className="eyebrow">COVER &amp; EXCESS</p>
        <h1 className="mt-2 text-ink">Three tiers. Pick one.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone md:text-base">
          Choose your protection tier during booking. Daily rate, excess, and
          bond are shown upfront before payment.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {tiers.map((t) => (
          <section
            key={t.id}
            className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition-shadow sm:p-7 ${
              t.popular
                ? "border-rust shadow-md ring-1 ring-rust/20"
                : "border-fog shadow-sm hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow text-stone">PROTECTION TIER</span>
                {t.popular && (
                  <span className="rounded-full bg-rust/10 px-3 py-0.5 text-[11px] font-semibold text-rust">
                    Most chosen
                  </span>
                )}
              </div>

              <h2 className="mt-3 font-display text-2xl font-semibold text-ink">
                {t.name}
              </h2>

              <div className="mt-4 flex items-baseline gap-1 border-b border-fog pb-4">
                <span className="price-mono text-3xl font-semibold text-ink">
                  {formatNZD(t.pricePerDay)}
                </span>
                <span className="text-xs font-medium text-stone">/day</span>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-fog/80 bg-bone/50 p-3.5 text-xs">
                <div>
                  <dt className="text-stone">Excess</dt>
                  <dd className="price-mono mt-0.5 text-sm font-semibold text-ink">
                    {formatNZD(t.excess)}
                  </dd>
                </div>
                <div className="border-l border-fog pl-3">
                  <dt className="text-stone">Bond</dt>
                  <dd className="price-mono mt-0.5 text-sm font-semibold text-bush">
                    {formatNZD(t.bond)}
                  </dd>
                </div>
              </dl>

              <ul className="mt-5 space-y-2 text-sm text-stone">
                {t.inclusions.map((inc) => (
                  <li key={inc} className="flex items-start gap-2">
                    <span className="mt-0.5 text-bush" aria-hidden="true">
                      ✓
                    </span>
                    <span className="text-ink">{inc}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 border-t border-fog pt-4">
              <Link
                href="/search"
                className={`block w-full rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition-colors ${
                  t.popular
                    ? "bg-rust text-white hover:bg-rust-dark"
                    : "border border-ink bg-white text-ink hover:bg-ink hover:text-bone"
                }`}
              >
                Search with this cover
              </Link>
            </div>
          </section>
        ))}
      </div>

      <p className="mt-8 rounded-xl border border-fog bg-bone/60 px-4 py-3 text-xs leading-relaxed text-stone">
        Cover is subject to full rental agreement terms. Drivers under 25 or on
        restricted/international licences may have specific conditions.
      </p>
    </article>
  );
}

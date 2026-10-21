import { getInsuranceTiers } from "@/lib/data";
import { formatNZD } from "@/lib/format";

export const metadata = { title: "Insurance" };

export default async function InsurancePage() {
  const tiers = await getInsuranceTiers();
  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">INSURANCE</p>
      <h1 className="mt-3 text-ink">Three tiers. Pick one.</h1>
      <p className="mt-3 max-w-xl text-stone">
        You will choose a tier at booking step 3. Exactly one tier applies to
        every booking, and the daily cost is shown before you pay.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {tiers.map((t) => (
          <div key={t.id} className={`rounded-sm border p-6 ${t.popular ? "border-rust" : "border-fog"} bg-white`}>
            {t.popular && <p className="eyebrow text-rust">MOST CHOSEN</p>}
            <h2 className="mt-2 text-2xl text-ink">{t.name}</h2>
            <p className="price-mono mt-4 text-3xl text-ink">
              {formatNZD(t.pricePerDay)}
              <span className="text-sm text-stone">/day</span>
            </p>
            <p className="mt-2 text-sm text-stone">Excess: {formatNZD(t.excess)}</p>
            <p className="text-sm text-stone">Bond: {formatNZD(t.bond)}</p>
            <ul className="mt-6 space-y-1 text-sm text-stone">
              {t.inclusions.map((i) => <li key={i}>· {i}</li>)}
            </ul>
          </div>
        ))}
      </div>

      <p className="mt-10 text-xs text-stone">
        Insurance is subject to the full policy wording in your rental agreement.
        Drivers under 25 may be subject to additional conditions.
      </p>
    </article>
  );
}

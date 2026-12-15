export const dynamic = "force-dynamic";
import { requireCustomer } from "@/lib/auth/customer";
import { DataExportButton } from "@/components/customer/data-export-button";
import { DeleteAccountForm } from "@/components/customer/delete-account-form";

export const metadata = { title: "Data & privacy" };

export default async function DataPage() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
        <p className="eyebrow">PRIVACY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          Your data
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone">
          Under the New Zealand Privacy Act 2020, you have the right to access,
          correct, and request deletion of your personal information.
        </p>
      </header>

      <section className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
        <p className="eyebrow text-bush">EXPORT</p>
        <h2 className="mt-1.5 text-lg font-semibold text-ink">
          Download your records
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-stone">
          Download a JSON file containing your profile, bookings, reviews, and
          any other personal data we hold about you.
        </p>
        <div className="mt-4">
          <DataExportButton />
        </div>
      </section>

      <section className="rounded-2xl border border-error/40 bg-error/5 p-6">
        <p className="eyebrow text-error">DELETE ACCOUNT</p>
        <h2 className="mt-1.5 text-lg font-semibold text-ink">
          Permanent account removal
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-stone">
          Deleting your account removes your profile and signs you out
          everywhere. Any future bookings will be cancelled. Past bookings are
          retained for seven years as required by the Tax Administration Act.
        </p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}

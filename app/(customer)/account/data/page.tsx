import { requireCustomer } from "@/lib/auth/customer";
import { DataExportButton } from "@/components/customer/data-export-button";
import { DeleteAccountForm } from "@/components/customer/delete-account-form";

export const metadata = { title: "Data & privacy" };

export default async function DataPage() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">PRIVACY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">Your data</h1>
        <p className="mt-2 text-sm text-stone">
          Under the New Zealand Privacy Act 2020, you have the right to access,
          correct, and request deletion of your personal information.
        </p>
      </header>

      <section className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-3">EXPORT</p>
        <p className="text-sm text-stone">
          Download a JSON file with your profile, bookings, reviews, and any other
          personal data we hold about you.
        </p>
        <div className="mt-4">
          <DataExportButton />
        </div>
      </section>

      <section className="rounded-sm border border-error/40 bg-error/5 p-5">
        <p className="eyebrow text-error mb-3">DELETE</p>
        <p className="text-sm text-stone">
          Deleting your account removes your profile and signs you out everywhere.
          Any future bookings will be cancelled. Past bookings are retained for
          seven years as required by the Tax Administration Act.
        </p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}

import { requireCustomer } from "@/lib/auth/customer";
import { SignOutAllForm } from "@/components/customer/sign-out-all-form";

export const metadata = { title: "Sessions" };

export default async function SessionsPage() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">SECURITY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">Sessions</h1>
        <p className="mt-2 text-sm text-stone">
          You&rsquo;re currently signed in on this device. If you suspect any other
          device has access to your account, sign out everywhere.
        </p>
      </header>

      <div className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-3">CURRENT SESSION</p>
        <p className="text-sm text-ink">{auth.user.email}</p>
        <p className="mt-1 text-xs text-stone">Sessions expire automatically after 10 minutes of inactivity.</p>
      </div>

      <SignOutAllForm />
    </div>
  );
}

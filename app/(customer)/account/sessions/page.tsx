export const dynamic = "force-dynamic";
import { requireCustomer } from "@/lib/auth/customer";
import { SignOutAllForm } from "@/components/customer/sign-out-all-form";

export const metadata = { title: "Sessions" };

export default async function SessionsPage() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
        <p className="eyebrow">SECURITY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          Sessions
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone">
          You are currently signed in on this device. If you suspect another
          device has access to your account, sign out everywhere.
        </p>
      </header>

      <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow text-bush">CURRENT SESSION</p>
          <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">
            Active now
          </span>
        </div>
        <p className="mt-2 text-sm font-semibold text-ink">{auth.user.email}</p>
        <p className="mt-1 text-xs text-stone">
          Sessions expire automatically after 10 minutes of inactivity.
        </p>
      </div>

      <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
        <SignOutAllForm />
      </div>
    </div>
  );
}

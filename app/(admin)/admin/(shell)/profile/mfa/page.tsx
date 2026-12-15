export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser, requireWrite } from "@/lib/auth/guard";
import { MfaEnrolForm } from "@/components/admin/mfa-enrol-form";

export const metadata = { title: "MFA enrolment" };

export default async function MfaEnrolPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  const auth = await requireWrite();
  if (!auth.ok && auth.reason === "mfa_required") {
    redirect("/admin/mfa");
  }
  if (!auth.ok) redirect("/");

  const factors: Array<{ id: string; friendly_name?: string | null; factor_type?: string }> = [];
  const enrolled = factors.length > 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-4">
      <Link href="/admin/profile" className="inline-flex items-center gap-1 text-xs font-medium text-stone hover:text-ink">
        &larr; Profile
      </Link>

      <header className="rounded-2xl border border-fog bg-white p-5 shadow-2xs">
        <p className="eyebrow">SECURITY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">Two-factor authentication</h1>
        <p className="mt-2 text-sm leading-relaxed text-stone">
          Protect your admin account with an authenticator app (Google Authenticator, 1Password, Authy, or similar). Once enrolled, every sign-in will require a code.
        </p>
      </header>

      {enrolled ? (
        <div className="rounded-2xl border border-emerald-400 bg-emerald-50 p-6 shadow-2xs">
          <p className="text-sm font-semibold text-emerald-950">Enrolled</p>
          <p className="mt-2 text-sm text-emerald-900">
            MFA is active on your account. You will be asked for a code every time you sign in.
          </p>
          <p className="mt-4 text-xs text-emerald-900/80">
            Enrolled factor: {factors[0].friendly_name ?? factors[0].factor_type}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
          <MfaEnrolForm />
        </div>
      )}
    </div>
  );
}

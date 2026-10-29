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
    // Already enrolled, needs verification - redirect to verify page
    redirect("/admin/mfa");
  }
  if (!auth.ok) redirect("/");

  const factors = (user.factors ?? []).filter((f) => f.status === "verified");
  const enrolled = factors.length > 0;

  return (
    <div className="mx-auto max-w-2xl py-12">
      <Link href="/admin/profile" className="text-xs text-stone hover:text-ink">← Profile</Link>
      <p className="eyebrow mt-4">SECURITY</p>
      <h1 className="mt-2 text-3xl text-ink">Two-factor authentication</h1>

      {enrolled ? (
        <div className="mt-6 rounded-sm border border-success/40 bg-success/5 p-6">
          <p className="text-sm font-medium text-success">Enrolled</p>
          <p className="mt-2 text-sm text-stone">
            MFA is active on your account. You&rsquo;ll be asked for a code every
            time you sign in.
          </p>
          <p className="mt-4 text-xs text-stone">
            Enrolled factor: {factors[0].friendly_name ?? factors[0].factor_type}
          </p>
        </div>
      ) : (
        <>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone">
            Protect your admin account with an authenticator app (Google
            Authenticator, 1Password, Authy, or similar). Once enrolled,
            every sign-in will require a code.
          </p>
          <div className="mt-8">
            <MfaEnrolForm />
          </div>
        </>
      )}
    </div>
  );
}

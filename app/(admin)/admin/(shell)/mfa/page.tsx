export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/guard";
import { MfaVerifyForm } from "@/components/admin/mfa-verify-form";

export const metadata = { title: "Verify MFA" };

export default async function MfaPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");

  const factors: Array<{ id: string; friendly_name?: string | null; factor_type?: string }> = [];
  if (factors.length === 0) {
    // No MFA enrolled - go to profile to enrol
    redirect("/admin/profile/mfa");
  }

  return (
    <div className="mx-auto max-w-md py-16">
      <p className="eyebrow">SECURITY</p>
      <h1 className="mt-3 text-2xl text-ink">Two-factor authentication</h1>
      <p className="mt-3 text-sm text-stone">
        Enter the 6-digit code from your authenticator app to continue.
      </p>
      <div className="mt-8">
        <MfaVerifyForm factorId={factors[0].id} />
      </div>
      <p className="mt-8 text-xs text-stone">
        Lost access to your authenticator?{" "}
        <Link href="/admin/profile/mfa/reset" className="text-rust hover:underline">
          Request an admin reset
        </Link>
      </p>
    </div>
  );
}

export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getMfaStatus } from "@/lib/auth/mfa";
import { INACTIVITY_TIMEOUT_MINUTES } from "@/lib/auth/inactivity";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Profile · Admin" };

export default async function ProfilePage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");
  const mfa = await getMfaStatus();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="rounded-2xl border border-fog bg-white p-5 shadow-2xs">
        <p className="eyebrow">PROFILE &amp; SECURITY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">Your account</h1>
        <p className="mt-1.5 text-sm text-stone">{auth.user.email}</p>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-fog bg-bone px-3 py-1 text-[11px] font-medium text-stone">
          <span>Idle auto-logout:</span>
          <span className="font-semibold text-ink">{INACTIVITY_TIMEOUT_MINUTES} mins</span>
        </div>
      </header>

      <div className="space-y-3">
        <Link
          href="/admin/profile/password"
          className="flex items-center justify-between rounded-2xl border border-fog bg-white p-4 shadow-2xs transition-colors hover:border-stone hover:bg-bone/40"
        >
          <div>
            <p className="font-semibold text-ink">Password</p>
            <p className="mt-0.5 text-xs text-stone">Change your sign-in password</p>
          </div>
          <span className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-rust">&rarr;</span>
        </Link>

        <Link
          href="/admin/profile/mfa"
          className="flex items-center justify-between rounded-2xl border border-fog bg-white p-4 shadow-2xs transition-colors hover:border-stone hover:bg-bone/40"
        >
          <div>
            <p className="font-semibold text-ink">Two-factor authentication</p>
            <p className="mt-0.5 text-xs text-stone">
              {mfa.state === "not_enrolled" && "Not enrolled - recommended for all admin users"}
              {mfa.state === "enrolled_needs_verification" && "Enrolled - verification required on next request"}
              {mfa.state === "verified" && "Enrolled and verified"}
            </p>
          </div>
          <Badge variant={mfa.state === "verified" ? "success" : mfa.state === "enrolled_needs_verification" ? "warning" : "default"}>
            {mfa.state === "verified" ? "Active" : mfa.state === "enrolled_needs_verification" ? "Verify" : "Off"}
          </Badge>
        </Link>

        <Link
          href="/admin/profile/sessions"
          className="flex items-center justify-between rounded-2xl border border-fog bg-white p-4 shadow-2xs transition-colors hover:border-stone hover:bg-bone/40"
        >
          <div>
            <p className="font-semibold text-ink">Sessions</p>
            <p className="mt-0.5 text-xs text-stone">Sign out all other devices</p>
          </div>
          <span className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-rust">&rarr;</span>
        </Link>
      </div>
    </div>
  );
}

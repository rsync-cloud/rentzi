import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getMfaStatus } from "@/lib/auth/mfa";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Profile · Admin" };

export default async function ProfilePage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");
  const mfa = await getMfaStatus();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <p className="eyebrow">PROFILE</p>
        <h1 className="mt-2 text-3xl text-ink">Your account</h1>
        <p className="mt-2 text-sm text-stone">{auth.user.email}</p>
      </header>

      <div className="space-y-2">
        <Link
          href="/admin/profile/password"
          className="flex items-center justify-between rounded-sm border border-fog bg-white p-4 hover:border-stone"
        >
          <div>
            <p className="font-medium text-ink">Password</p>
            <p className="text-xs text-stone">Change your sign-in password</p>
          </div>
          <span className="text-rust">→</span>
        </Link>

        <Link
          href="/admin/profile/mfa"
          className="flex items-center justify-between rounded-sm border border-fog bg-white p-4 hover:border-stone"
        >
          <div>
            <p className="font-medium text-ink">Two-factor authentication</p>
            <p className="text-xs text-stone">
              {mfa.state === "not_enrolled" && "Not enrolled — recommended for all admin users"}
              {mfa.state === "enrolled_needs_verification" && "Enrolled — verification required on next request"}
              {mfa.state === "verified" && "Enrolled and verified"}
            </p>
          </div>
          <Badge variant={mfa.state === "verified" ? "success" : mfa.state === "enrolled_needs_verification" ? "warning" : "default"}>
            {mfa.state === "verified" ? "Active" : mfa.state === "enrolled_needs_verification" ? "Verify" : "Off"}
          </Badge>
        </Link>

        <Link
          href="/admin/profile/sessions"
          className="flex items-center justify-between rounded-sm border border-fog bg-white p-4 hover:border-stone"
        >
          <div>
            <p className="font-medium text-ink">Sessions</p>
            <p className="text-xs text-stone">Sign out all other devices</p>
          </div>
          <span className="text-rust">→</span>
        </Link>
      </div>
    </div>
  );
}

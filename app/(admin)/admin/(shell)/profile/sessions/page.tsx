export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRead } from "@/lib/auth/guard";
import { SessionRevokeForm } from "@/components/admin/session-revoke-form";

export const metadata = { title: "Sessions · Admin" };

export default async function SessionsPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-4">
      <Link href="/admin/profile" className="inline-flex items-center gap-1 text-xs font-medium text-stone hover:text-ink">
        &larr; Profile
      </Link>

      <header className="rounded-2xl border border-fog bg-white p-5 shadow-2xs">
        <p className="eyebrow">SECURITY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">Active sessions</h1>
        <p className="mt-2 text-sm text-stone">
          If you suspect your account has been accessed without authorisation, sign out of all devices below.
        </p>
      </header>

      <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
        <SessionRevokeForm />
      </div>
    </div>
  );
}

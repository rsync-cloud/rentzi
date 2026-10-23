import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { SessionRevokeForm } from "@/components/admin/session-revoke-form";

export const metadata = { title: "Sessions · Admin" };

export default async function SessionsPage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  return (
    <div className="mx-auto max-w-2xl py-12">
      <p className="eyebrow">SECURITY</p>
      <h1 className="mt-2 text-3xl text-ink">Active sessions</h1>
      <p className="mt-3 text-sm text-stone">
        If you suspect your account has been accessed without authorisation,
        sign out of all devices below.
      </p>
      <div className="mt-8">
        <SessionRevokeForm />
      </div>
    </div>
  );
}

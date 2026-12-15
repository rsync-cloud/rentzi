export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRead } from "@/lib/auth/guard";
import { PasswordForm } from "@/components/admin/password-form";

export const metadata = { title: "Change password · Admin" };

export default async function PasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ first?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");
  const sp = await searchParams;
  const isFirst = sp.first === "true";

  return (
    <div className="mx-auto max-w-lg space-y-6 py-4">
      <Link href="/admin/profile" className="inline-flex items-center gap-1 text-xs font-medium text-stone hover:text-ink">
        &larr; Profile
      </Link>

      <header className="rounded-2xl border border-fog bg-white p-5 shadow-2xs">
        <p className="eyebrow">SECURITY</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          {isFirst ? "Welcome - set your password" : "Change your password"}
        </h1>
        <p className="mt-2 text-sm text-stone">
          {isFirst
            ? "You were invited to Rentzi. Set a password to continue."
            : "Choose a strong password of at least 12 characters."}
        </p>
      </header>

      <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
        <PasswordForm isFirst={isFirst} />
      </div>
    </div>
  );
}

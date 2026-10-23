import { redirect } from "next/navigation";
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
    <div className="mx-auto max-w-md py-12">
      <p className="eyebrow">SECURITY</p>
      <h1 className="mt-2 text-3xl text-ink">
        {isFirst ? "Welcome — set your password" : "Change your password"}
      </h1>
      <p className="mt-3 text-sm text-stone">
        {isFirst
          ? "You were invited to FernDrive. Set a password to continue."
          : "Choose a strong password of at least 12 characters."}
      </p>
      <div className="mt-8">
        <PasswordForm isFirst={isFirst} />
      </div>
    </div>
  );
}

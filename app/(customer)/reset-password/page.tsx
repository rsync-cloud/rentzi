export const dynamic = "force-dynamic";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = { title: "Set new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ after?: string }>;
}) {
  const sp = await searchParams;
  const after: "customer" | "admin" = sp.after === "admin" ? "admin" : "customer";
  return (
    <AuthShell
      eyebrow="ACCOUNT"
      title="Set a new password"
      subtitle="Choose a strong password of at least 12 characters."
      footer={
        <Link href="/login" className="text-rust hover:underline">Back to sign in</Link>
      }
    >
      <ResetPasswordForm after={after} />
    </AuthShell>
  );
}

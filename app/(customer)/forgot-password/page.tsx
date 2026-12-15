export const dynamic = "force-dynamic";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const sp = await searchParams;
  const expired = sp.expired === "1";

  return (
    <AuthShell
      eyebrow="ACCOUNT"
      title="Reset your password"
      subtitle={
        expired
          ? "That link has already been used or has expired. Request a new one."
          : "Enter your email and we'll send you a reset link."
      }
      footer={
        <Link href="/login" className="text-rust hover:underline">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm initialExpired={expired} />
    </AuthShell>
  );
}
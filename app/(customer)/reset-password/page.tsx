import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = { title: "Set new password" };

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="ACCOUNT"
      title="Set a new password"
      subtitle="Choose a strong password of at least 12 characters."
      footer={
        <Link href="/login" className="text-rust hover:underline">Back to sign in</Link>
      }
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}

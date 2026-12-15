export const dynamic = "force-dynamic";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="ACCOUNT"
      title="Create your account"
      subtitle="Keep your bookings, documents, and driver details in one place."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-rust hover:underline">Sign in</Link>
        </>
      }
    >
      <SignupForm />
    </AuthShell>
  );
}

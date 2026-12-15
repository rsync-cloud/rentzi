export const dynamic = "force-dynamic";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="MEMBER ACCOUNT"
      title="Sign in"
      subtitle="Manage your bookings, driver details, and receipts in one place."
      footer={
        <>
          No account yet?{" "}
          <Link href="/signup" className="font-semibold text-rust hover:underline">
            Create one
          </Link>
          {" · "}
          <Link href="/" className="font-semibold text-rust hover:underline">
            Book as guest
          </Link>
        </>
      }
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}

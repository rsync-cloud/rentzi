import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="ACCOUNT"
      title="Sign in"
      subtitle="Access your bookings and documents."
      footer={
        <>
          No account yet?{" "}
          <Link href="/signup" className="text-rust hover:underline">Create one</Link>
          {" · "}
          <Link href="/" className="text-rust hover:underline">Book as guest</Link>
        </>
      }
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}

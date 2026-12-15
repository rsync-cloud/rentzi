export const dynamic = "force-dynamic";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/customer";

export const metadata = {
  title: "Admin sign in",
  description: "Staff sign-in for the Rentzi admin portal. Authorized personnel only.",
};

const ADMIN_ROLES = ["super_admin", "manager", "staff", "read_only"];

export default async function AdminLoginPage() {
  const user = await getCurrentUser();
  if (user) {
    const profile = await getCurrentProfile();
    if (profile && ADMIN_ROLES.includes(profile.role)) {
      redirect("/admin");
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bone px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center">
          <p className="eyebrow text-bush">RENTZI</p>
        </div>
        <Suspense fallback={<div className="h-96 rounded-3xl border border-fog bg-white" />}>
          <AdminLoginForm />
        </Suspense>
      </div>
    </main>
  );
}

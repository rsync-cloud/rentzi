export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { AdminForgotPasswordForm } from "@/components/admin/admin-forgot-password-form";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/customer";

export const metadata = {
  title: "Admin password reset",
  description:
    "Reset your Rentzi staff account password. Authorized personnel only.",
};

const ADMIN_ROLES = ["super_admin", "manager", "staff", "read_only"];

export default async function AdminForgotPasswordPage() {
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
        <AdminForgotPasswordForm />
      </div>
    </main>
  );
}

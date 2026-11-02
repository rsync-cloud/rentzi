import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/customer";

export const metadata = {
  title: "Admin sign in",
  description: "Staff sign-in for the FernDrive admin portal. Authorized personnel only.",
};

const ADMIN_ROLES = ["super_admin", "manager", "staff", "read_only"];

export default async function AdminLoginPage() {
  const user = await getCurrentUser();
  if (user) {
    const profile = await getCurrentProfile();
    if (profile && ADMIN_ROLES.includes(profile.role)) {
      redirect("/admin");
    }
    // Signed in as customer - leave on page so form can reject + sign out
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bone px-4">
      <div className="w-full max-w-md">
        <p className="eyebrow mb-3 text-center">FERNDRIVE</p>
        <AdminLoginForm />
      </div>
    </main>
  );
}

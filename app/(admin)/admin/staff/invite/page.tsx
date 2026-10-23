import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { StaffInviteForm } from "@/components/admin/staff-invite-form";

export const metadata = { title: "Invite staff · Admin" };

export default async function InviteStaffPage() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : auth.reason === "mfa_required" ? "/admin/mfa" : "/admin/staff");

  return (
    <div className="mx-auto max-w-2xl py-12">
      <p className="eyebrow">STAFF</p>
      <h1 className="mt-2 text-3xl text-ink">Invite a staff member</h1>
      <p className="mt-3 text-sm text-stone">
        They&rsquo;ll receive a sign-in email. Once they&rsquo;ve set a password,
        they can access the admin portal at their assigned role.
      </p>
      <div className="mt-8">
        <StaffInviteForm />
      </div>
    </div>
  );
}

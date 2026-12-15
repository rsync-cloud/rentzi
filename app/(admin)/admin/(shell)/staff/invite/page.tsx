export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { StaffInviteForm } from "@/components/admin/staff-invite-form";

export const metadata = { title: "Invite staff · Admin" };

export default async function InviteStaffPage() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    redirect(
      auth.reason === "unauthenticated"
        ? "/admin/login"
        : auth.reason === "mfa_required"
          ? "/admin/mfa"
          : "/admin/staff",
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <Link
        href="/admin/staff"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition-colors hover:text-ink"
      >
        &larr; Back to staff
      </Link>

      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">TEAM &amp; ROLES</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">
          Invite a staff member
        </h1>
        <p className="mt-1.5 text-sm text-stone">
          They&rsquo;ll receive an email link to set their password and access the admin portal at their assigned role.
        </p>
      </header>

      <StaffInviteForm />
    </div>
  );
}

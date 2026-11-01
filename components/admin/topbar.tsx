import { getCurrentProfile } from "@/lib/auth/customer";
import { NotificationBell } from "@/components/admin/notification-bell";
import { SignOutButton } from "@/components/admin/sign-out-button";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
  read_only: "Read-only",
};

export async function Topbar() {
  const profile = await getCurrentProfile();
  const roleLabel = profile ? ROLE_LABEL[profile.role] ?? profile.role : "";

  return (
    <header className="flex h-16 items-center justify-between border-b border-fog bg-bone px-4 md:px-6">
      <p className="text-sm font-medium text-stone">Admin portal</p>
      <div className="flex items-center gap-3">
        {profile && (
          <span className="hidden text-xs text-stone sm:block">
            {profile.email} - {roleLabel}
          </span>
        )}
        <NotificationBell />
        <SignOutButton />
      </div>
    </header>
  );
}

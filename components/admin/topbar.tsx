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
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-fog bg-white/95 px-4 backdrop-blur-xs md:px-6">
      <div className="flex items-center gap-2.5">
        <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
        <p className="text-sm font-semibold text-ink">Admin Portal</p>
      </div>
      <div className="flex items-center gap-2.5">
        {profile && (
          <div className="hidden items-center gap-2 rounded-full border border-fog bg-bone px-3 py-1 text-xs sm:flex">
            <span className="font-medium text-ink">{profile.email}</span>
            {roleLabel && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-stone">
                {roleLabel}
              </span>
            )}
          </div>
        )}
        <NotificationBell />
        <SignOutButton />
      </div>
    </header>
  );
}

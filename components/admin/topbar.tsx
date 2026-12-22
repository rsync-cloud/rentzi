import { getCurrentProfile } from "@/lib/auth/customer";
import { NotificationBell } from "@/components/admin/notification-bell";
import { SignOutButton } from "@/components/admin/sign-out-button";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
  read_only: "Read-only",
};

function getInitials(email: string): string {
  const local = email.split("@")[0] ?? "A";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

export async function Topbar() {
  const profile = await getCurrentProfile();
  const roleLabel = profile ? ROLE_LABEL[profile.role] ?? profile.role : "";
  const initials = profile?.email ? getInitials(profile.email) : "AD";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-fog bg-white/95 px-4 backdrop-blur-xs md:px-6">
      {/* Left: Brand & Portal Context */}
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="flex h-2.5 w-2.5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20"
          aria-hidden="true"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
        </span>
        <div className="leading-tight">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone">
            Rentzi Operations
          </p>
          <p className="text-sm font-display font-semibold tracking-tight text-ink">
            Admin Portal
          </p>
        </div>
      </div>

      {/* Right: User Identity & Actions */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        {profile && (
          <div className="hidden h-10 items-center gap-2.5 rounded-full border border-fog bg-bone/80 pl-1.5 pr-3 sm:flex">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold tracking-wide text-bone"
            >
              {initials}
            </span>
            <span className="max-w-[190px] truncate text-xs font-medium text-ink">
              {profile.email}
            </span>
            {roleLabel && (
              <span className="shrink-0 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                {roleLabel}
              </span>
            )}
          </div>
        )}

        <div className="hidden h-6 w-px bg-fog sm:block" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <NotificationBell />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}

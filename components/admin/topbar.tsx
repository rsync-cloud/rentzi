import { SignOutButton } from "@/components/admin/sign-out-button";

export function Topbar() {
  return (
    <header className="flex h-16 items-center justify-between border-b border-fog bg-bone px-4 md:px-6">
      <p className="text-sm font-medium text-stone">Admin portal</p>
      <div className="flex items-center gap-3">
        <span className="hidden text-xs text-stone sm:block">
          MFA required · 30 min idle timeout
        </span>
        <SignOutButton />
      </div>
    </header>
  );
}

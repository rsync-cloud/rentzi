"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changePasswordAction } from "@/app/(admin)/admin/(shell)/profile/password/actions";

export function PasswordForm({ isFirst }: { isFirst: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      currentPassword: String(fd.get("currentPassword") ?? ""),
      newPassword: String(fd.get("newPassword") ?? ""),
      confirmPassword: String(fd.get("confirmPassword") ?? ""),
      isFirst,
    };
    startTransition(async () => {
      const res = await changePasswordAction(payload);
      if (!res.ok) { setError(res.error); return; }
      router.push("/admin");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-fog bg-white p-6">
      {!isFirst && (
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">
            Current password <span className="text-rust">*</span>
          </label>
          <input name="currentPassword" type="password" required autoComplete="current-password" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </div>
      )}
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          New password <span className="text-rust">*</span>
        </label>
        <input name="newPassword" type="password" required minLength={12} autoComplete="new-password" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        <p className="mt-1 text-xs text-stone">At least 12 characters.</p>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Confirm new password <span className="text-rust">*</span>
        </label>
        <input name="confirmPassword" type="password" required autoComplete="new-password" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
      </div>

      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : isFirst ? "Set password and continue" : "Change password"}
      </button>
    </form>
  );
}

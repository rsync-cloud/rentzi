"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { inviteStaffAction } from "@/app/(admin)/admin/(shell)/staff/actions";

const ROLES = [
  { value: "staff", label: "Staff - can view and create bookings, cannot manage vehicles or staff" },
  { value: "manager", label: "Manager - can manage vehicles, bookings, refunds. Cannot change staff roles" },
  { value: "super_admin", label: "Super Admin - full access including staff management and business settings" },
  { value: "read_only", label: "Read-only - view reports and dashboard only, no mutations" },
];

export function StaffInviteForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      email: String(fd.get("email") ?? ""),
      firstName: String(fd.get("firstName") ?? ""),
      lastName: String(fd.get("lastName") ?? ""),
      role: String(fd.get("role") ?? "staff"),
    };
    startTransition(async () => {
      const res = await inviteStaffAction(payload);
      if (!res.ok) { setError(res.error); return; }
      setSuccess(`Invited ${payload.email} as ${payload.role}.`);
      (e.target as HTMLFormElement).reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-fog bg-white p-6">
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          First name <span className="text-rust">*</span>
        </label>
        <input name="firstName" required maxLength={50} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Last name <span className="text-rust">*</span>
        </label>
        <input name="lastName" required maxLength={50} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Email <span className="text-rust">*</span>
        </label>
        <input name="email" type="email" required className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone">
          Role <span className="text-rust">*</span>
        </label>
        <select name="role" required defaultValue="staff" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
          {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>

      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>
      )}
      {success && (
        <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">{success}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Inviting…" : "Send invitation"}
      </button>

      <p className="text-xs text-stone">
        They&rsquo;ll receive a magic-link email from Supabase to sign in. If
        the email doesn&apos;t arrive within a few minutes, ask them to check
        spam, or resend from the staff detail page.
      </p>
    </form>
  );
}

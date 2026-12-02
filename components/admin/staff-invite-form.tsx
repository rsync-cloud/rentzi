"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { inviteStaffAction } from "@/app/(admin)/admin/(shell)/staff/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

const ROLE_OPTIONS: readonly DropdownOption[] = [
  { value: "staff", label: "Staff — Bookings & check-in/out" },
  { value: "manager", label: "Manager — Fleet, bookings & refunds" },
  { value: "super_admin", label: "Super Admin — Full access & staff admin" },
  { value: "read_only", label: "Read-only — View & export only" },
];

export function StaffInviteForm() {
  const router = useRouter();
  const [role, setRole] = useState("staff");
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
      role: String(fd.get("role") ?? role),
    };
    startTransition(async () => {
      try {
        const res = await inviteStaffAction(payload);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(`Invited ${payload.email} as ${payload.role}.`);
        (e.target as HTMLFormElement).reset();
        setRole("staff");
        router.refresh();
      } catch {
        setError("Failed to send invitation. Please try again.");
      }
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-3xl border border-fog bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="border-b border-fog pb-4">
        <p className="eyebrow text-rust">STAFF INVITATION</p>
        <h2 className="mt-1 font-display text-xl font-semibold text-ink">
          Account &amp; Role Details
        </h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="firstName" className="mb-1.5 block text-xs font-semibold text-stone">
            First name <span className="text-rust">*</span>
          </label>
          <input
            id="firstName"
            name="firstName"
            required
            maxLength={50}
            className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>
        <div>
          <label htmlFor="lastName" className="mb-1.5 block text-xs font-semibold text-stone">
            Last name <span className="text-rust">*</span>
          </label>
          <input
            id="lastName"
            name="lastName"
            required
            maxLength={50}
            className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>
      </div>

      <div>
        <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-stone">
          Work email <span className="text-rust">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="colleague@ferndrive.co.nz"
          className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-stone">
          Role <span className="text-rust">*</span>
        </label>
        <CustomDropdown
          name="role"
          ariaLabel="Staff role"
          value={role}
          onChange={setRole}
          options={ROLE_OPTIONS}
          required
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950"
        >
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-950"
        >
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Sending invitation..." : "Send invitation"}
      </button>

      <p className="text-xs text-stone">
        They&rsquo;ll receive an email link to set their password and access the admin portal.
      </p>
    </form>
  );
}

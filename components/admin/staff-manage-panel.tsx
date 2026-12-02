"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  changeRoleAction,
  setStaffActiveAction,
  resetStaffMfaAction,
} from "@/app/(admin)/admin/(shell)/staff/actions";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

const ROLE_OPTIONS: readonly DropdownOption[] = [
  { value: "staff", label: "Staff" },
  { value: "manager", label: "Manager" },
  { value: "super_admin", label: "Super Admin" },
  { value: "read_only", label: "Read-only" },
];

export function StaffManagePanel({
  staffProfileId,
  userId,
  currentRole,
  currentActive,
  isSelf,
}: {
  staffProfileId: string;
  userId: string;
  currentRole: string;
  currentActive: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [role, setRole] = useState(currentRole);
  const [active, setActive] = useState(currentActive);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function saveRole() {
    setError(null);
    setMsg(null);
    startTransition(async () => {
      try {
        const res = await changeRoleAction({ userId, role });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setMsg("Role updated.");
        router.refresh();
      } catch {
        setError("Failed to update role.");
      }
    });
  }

  function toggleActive() {
    setError(null);
    setMsg(null);
    startTransition(async () => {
      try {
        const res = await setStaffActiveAction({ staffProfileId, active: !active });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setActive(!active);
        setMsg(!active ? "Staff reactivated." : "Staff deactivated.");
        router.refresh();
      } catch {
        setError("Failed to update staff status.");
      }
    });
  }

  function resetMfa() {
    if (
      !confirm(
        "Remove all MFA factors for this user? They will be asked to enrol again on next sign-in.",
      )
    ) {
      return;
    }
    setError(null);
    setMsg(null);
    startTransition(async () => {
      try {
        const res = await resetStaffMfaAction(staffProfileId);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setMsg("MFA reset.");
        router.refresh();
      } catch {
        setError("Failed to reset MFA.");
      }
    });
  }

  return (
    <div className="space-y-6 rounded-3xl border border-fog bg-white p-6 shadow-xs">
      <section className="rounded-2xl border border-fog bg-bone/40 p-4">
        <p className="eyebrow text-rust">ROLE ASSIGNMENT</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <CustomDropdown
              ariaLabel="Staff role"
              value={role}
              onChange={setRole}
              options={ROLE_OPTIONS}
            />
          </div>
          <button
            type="button"
            onClick={saveRole}
            disabled={pending || role === currentRole}
            className="rounded-full bg-rust px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save role
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-fog bg-bone/40 p-4">
        <p className="eyebrow text-stone">ACCOUNT STATUS</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleActive}
            disabled={pending || isSelf}
            className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
              isSelf
                ? "cursor-not-allowed border-fog bg-white text-stone/60"
                : active
                  ? "border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-600 hover:text-white"
                  : "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-600 hover:text-white"
            }`}
          >
            {active ? "Deactivate staff" : "Reactivate staff"}
          </button>
          {isSelf && (
            <span className="text-xs text-stone">You cannot deactivate your own account.</span>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-fog bg-bone/40 p-4">
        <p className="eyebrow text-stone">MULTI-FACTOR AUTHENTICATION</p>
        <div className="mt-3">
          <button
            type="button"
            onClick={resetMfa}
            disabled={pending}
            className="rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-600 hover:text-white disabled:opacity-60"
          >
            Reset MFA
          </button>
          <p className="mt-2 text-xs text-stone">
            Removes enrolled authenticator factors so the user re-enrols on next sign-in.
          </p>
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950"
        >
          {error}
        </p>
      )}
      {msg && (
        <p
          role="status"
          className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-950"
        >
          {msg}
        </p>
      )}
    </div>
  );
}

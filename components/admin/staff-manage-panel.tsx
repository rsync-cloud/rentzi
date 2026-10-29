"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changeRoleAction, setStaffActiveAction, resetStaffMfaAction } from "@/app/(admin)/admin/(shell)/staff/actions";

const ROLES = ["staff", "manager", "super_admin", "read_only"] as const;

export function StaffManagePanel({
  staffProfileId, userId, currentRole, currentActive, isSelf,
}: {
  staffProfileId: string; userId: string; currentRole: string; currentActive: boolean; isSelf: boolean;
}) {
  const router = useRouter();
  const [role, setRole] = useState(currentRole);
  const [active, setActive] = useState(currentActive);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function saveRole() {
    setError(null); setMsg(null);
    startTransition(async () => {
      const res = await changeRoleAction({ userId, role });
      if (!res.ok) { setError(res.error); return; }
      setMsg("Role updated.");
      router.refresh();
    });
  }

  function toggleActive() {
    setError(null); setMsg(null);
    startTransition(async () => {
      const res = await setStaffActiveAction({ staffProfileId, active: !active });
      if (!res.ok) { setError(res.error); return; }
      setActive(!active);
      setMsg(!active ? "Staff reactivated." : "Staff deactivated.");
      router.refresh();
    });
  }

  function resetMfa() {
    if (!confirm("Remove all MFA factors for this user? They'll be asked to enrol again on next sign-in.")) return;
    setError(null); setMsg(null);
    startTransition(async () => {
      const res = await resetStaffMfaAction(staffProfileId);
      if (!res.ok) { setError(res.error); return; }
      setMsg("MFA reset.");
      router.refresh();
    });
  }

  return (
    <div className="rounded-sm border border-fog bg-white p-6 space-y-6">
      <section>
        <p className="eyebrow">ROLE</p>
        <div className="mt-3 flex gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            disabled={pending}
            className="flex-1 rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          >
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button
            type="button"
            onClick={saveRole}
            disabled={pending || role === currentRole}
            className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
          >
            Save role
          </button>
        </div>
      </section>

      <section>
        <p className="eyebrow">STATUS</p>
        <div className="mt-3">
          <button
            type="button"
            onClick={toggleActive}
            disabled={pending || isSelf}
            className={`rounded-sm border px-4 py-2 text-sm font-medium ${isSelf ? "border-fog text-stone/60" : active ? "border-error text-error hover:bg-error hover:text-white" : "border-success text-success hover:bg-success hover:text-white"}`}
          >
            {active ? "Deactivate staff" : "Reactivate staff"}
          </button>
          {isSelf && <p className="mt-2 text-xs text-stone">You cannot deactivate yourself.</p>}
        </div>
      </section>

      <section>
        <p className="eyebrow">MFA</p>
        <div className="mt-3">
          <button
            type="button"
            onClick={resetMfa}
            disabled={pending}
            className="rounded-sm border border-warning px-4 py-2 text-sm font-medium text-warning hover:bg-warning hover:text-white disabled:opacity-60"
          >
            Reset MFA
          </button>
          <p className="mt-2 text-xs text-stone">
            Removes all authenticator factors. The user will be asked to enrol again on next sign-in.
          </p>
        </div>
      </section>

      {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
      {msg && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">{msg}</p>}
    </div>
  );
}

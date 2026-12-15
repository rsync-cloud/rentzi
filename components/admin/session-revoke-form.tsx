"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signOutAllAction } from "@/app/(admin)/admin/(shell)/profile/sessions/actions";

export function SessionRevokeForm() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function executeSignOutAll() {
    setError(null);
    startTransition(async () => {
      const res = await signOutAllAction();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      sessionStorage.removeItem("__rentzi_last_activity");
      router.push("/admin/login");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone">
        This signs you out on every device, including this browser session.
      </p>
      {error && <p role="alert" className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950">{error}</p>}
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={pending}
          className="rounded-full border border-rose-500 px-5 py-2.5 text-sm font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-60"
        >
          Sign out all devices
        </button>
      ) : (
        <div className="rounded-2xl border border-rose-300 bg-rose-50/70 p-4 space-y-3">
          <p className="text-xs font-semibold text-rose-950">
            Confirm: sign out of all active sessions on every device?
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={executeSignOutAll}
              disabled={pending}
              className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
            >
              {pending ? "Signing out..." : "Yes, sign out all devices"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={pending}
              className="rounded-full border border-fog bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-bone"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

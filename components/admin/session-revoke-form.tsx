"use client";

import { useTransition } from "react";
import { signOutAllAction } from "@/app/(admin)/admin/(shell)/profile/sessions/actions";

export function SessionRevokeForm() {
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-4 rounded-sm border border-fog bg-white p-6">
      <p className="text-sm text-stone">
        This will sign you out on every device, including this one. You&rsquo;ll
        need to sign in again to continue.
      </p>
      <button
        type="button"
        onClick={() => {
          if (!confirm("Sign out of all devices?")) return;
          startTransition(async () => { await signOutAllAction(); });
        }}
        disabled={pending}
        className="rounded-sm border border-error px-5 py-2.5 text-sm font-medium text-error hover:bg-error hover:text-white disabled:opacity-60"
      >
        {pending ? "Signing out…" : "Sign out all devices"}
      </button>
    </div>
  );
}

"use client";

import { useTransition } from "react";
import { signOutAllDevicesAction } from "@/app/(customer)/account/sessions/actions";

export function SignOutAllForm() {
  const [pending, startTransition] = useTransition();

  return (
    <div className="rounded-sm border border-error/40 bg-error/5 p-5">
      <p className="text-sm font-medium text-ink">Sign out of all devices</p>
      <p className="mt-1 text-xs text-stone">
        Ends your session on every browser and phone. You&rsquo;ll need to sign in again.
      </p>
      <button
        onClick={() => {
          if (!confirm("Sign out of all devices?")) return;
          startTransition(async () => { await signOutAllDevicesAction(); });
        }}
        disabled={pending}
        className="mt-4 rounded-sm border border-error px-5 py-2.5 text-sm font-medium text-error hover:bg-error hover:text-white disabled:opacity-60"
      >
        {pending ? "Signing out…" : "Sign out everywhere"}
      </button>
    </div>
  );
}

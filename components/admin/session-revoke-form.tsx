"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signOutAllAction } from "@/app/(admin)/admin/(shell)/profile/sessions/actions";
import { createClient } from "@/lib/supabase/client";

function isStaleActionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    msg.includes("Failed to fetch") ||
    msg.includes("UnrecognizedActionError") ||
    msg.includes("Server Action")
  );
}

export function SessionRevokeForm() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [staleBuild, setStaleBuild] = useState(false);
  const [pending, startTransition] = useTransition();

  function executeSignOutAll() {
    setError(null);
    setStaleBuild(false);
    startTransition(async () => {
      try {
        const res = await signOutAllAction();
        if (!res.ok) {
          setError(res.error);
          return;
        }
        try {
          const supabase = createClient();
          await supabase.auth.signOut();
          sessionStorage.removeItem("__ferndrive_last_activity");
        } catch {}
        router.push("/admin/login");
        router.refresh();
      } catch (err) {
        if (isStaleActionError(err)) {
          setStaleBuild(true);
          setError(
            "App action manifest changed after an update. Reload the page to refresh actions.",
          );
        } else {
          setError("Network error while revoking sessions. Please try again.");
        }
      }
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone">
        This signs you out on every device, including this browser session. You will need to sign in again to continue.
      </p>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950"
        >
          <p>{error}</p>
          {staleBuild && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 rounded-lg border border-rose-500 bg-white px-3 py-1 text-xs font-semibold text-rose-950 hover:bg-rose-100"
            >
              Reload page now
            </button>
          )}
        </div>
      )}

      {!confirming ? (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setConfirming(true);
          }}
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

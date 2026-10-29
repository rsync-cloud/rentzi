"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useIdleTimeout } from "@/lib/hooks/use-idle-timeout";

const TEN_MINUTES = 10 * 60_000;

export function CustomerIdleGuard() {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleIdle = useCallback(async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    try { sessionStorage.removeItem("__ferndrive_last_activity"); } catch {}
    router.push("/login?reason=idle");
    router.refresh();
  }, [router]);

  const { showWarning, stayActive } = useIdleTimeout({
    timeoutMs: TEN_MINUTES,
    warningMs: 60_000,
    onIdle: handleIdle,
  });

  if (signingOut) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40">
        <div className="rounded-sm border border-fog bg-white p-6 shadow-xl">
          <p className="text-sm text-ink">Signing you out…</p>
        </div>
      </div>
    );
  }

  if (!showWarning) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40">
      <div className="w-full max-w-sm rounded-sm border border-fog bg-white p-6 shadow-xl">
        <p className="eyebrow text-warning">SESSION EXPIRING</p>
        <h2 className="mt-2 font-display text-lg font-semibold text-ink">Still there?</h2>
        <p className="mt-2 text-sm text-stone">
          For your security, you&rsquo;ll be signed out in 1 minute due to inactivity.
        </p>
        <div className="mt-4 flex justify-end">
          <button
            onClick={stayActive}
            className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
}

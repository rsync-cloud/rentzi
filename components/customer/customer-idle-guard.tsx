"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useIdleTimeout, broadcastIdleSignOut } from "@/lib/hooks/use-idle-timeout";
import {
  INACTIVITY_TIMEOUT_MINUTES,
  INACTIVITY_TIMEOUT_MS,
  INACTIVITY_WARNING_MS,
} from "@/lib/auth/inactivity";

function ActiveCustomerIdleTimer() {
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);

  const handleIdle = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    broadcastIdleSignOut();
    try {
      const supabase = createClient();
      await Promise.race([
        supabase.auth.signOut(),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // Proceed to login redirect even if signOut request fails
    }
    window.location.replace("/login?reason=idle");
  }, []);

  const { showWarning, stayActive } = useIdleTimeout({
    timeoutMs: INACTIVITY_TIMEOUT_MS,
    warningMs: INACTIVITY_WARNING_MS,
    onIdle: handleIdle,
  });

  if (signingOut) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs">
        <div className="rounded-2xl border border-fog bg-white p-6 shadow-xl">
          <p className="text-sm text-ink">Signing you out...</p>
        </div>
      </div>
    );
  }

  if (!showWarning) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-fog bg-white p-6 shadow-xl">
        <p className="eyebrow text-warning">SESSION EXPIRING</p>
        <h2 className="mt-2 font-display text-lg font-semibold text-ink">Still there?</h2>
        <p className="mt-2 text-sm text-stone">
          For your security, you will be signed out in 1 minute after {INACTIVITY_TIMEOUT_MINUTES} minutes of inactivity across all tabs.
        </p>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={stayActive}
            className="rounded-full bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
}

export function CustomerIdleGuard() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (active) setIsLoggedIn(Boolean(data.user));
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsLoggedIn(Boolean(session?.user));
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (!isLoggedIn) return null;
  return <ActiveCustomerIdleTimer />;
}

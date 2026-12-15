"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
      await Promise.race([
        fetch("/api/auth/logout", { method: "POST" }),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {}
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
    let active = true;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((raw) => { const d = raw as { authenticated?: boolean }; {
        if (active) setIsLoggedIn(Boolean(d?.authenticated)); } })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!isLoggedIn) return null;
  return <ActiveCustomerIdleTimer />;
}

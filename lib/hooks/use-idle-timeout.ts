"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "__ferndrive_last_activity";

export function useIdleTimeout({
  timeoutMs,
  warningMs = 60_000,
  onIdle,
}: {
  timeoutMs: number;
  warningMs?: number;
  onIdle: () => void;
}) {
  const [showWarning, setShowWarning] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const warningRef = useRef<NodeJS.Timeout | null>(null);
  const idleRef = useRef(onIdle);
  idleRef.current = onIdle;

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) { clearTimeout(timeoutRef.current); timeoutRef.current = null; }
    if (warningRef.current) { clearTimeout(warningRef.current); warningRef.current = null; }
  }, []);

  const schedule = useCallback((remainingMs: number) => {
    clearTimers();
    setShowWarning(false);
    if (remainingMs <= 0) { idleRef.current(); return; }
    const warningDelay = Math.max(0, remainingMs - warningMs);
    warningRef.current = setTimeout(() => setShowWarning(true), warningDelay);
    timeoutRef.current = setTimeout(() => idleRef.current(), remainingMs);
  }, [clearTimers, warningMs]);

  const recordActivity = useCallback(() => {
    try { sessionStorage.setItem(STORAGE_KEY, String(Date.now())); } catch {}
    schedule(timeoutMs);
  }, [schedule, timeoutMs]);

  // On mount: restore last-activity and schedule from remaining time
  useEffect(() => {
    let last = Date.now();
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) last = parseInt(stored, 10) || Date.now();
    } catch {}
    const remaining = timeoutMs - (Date.now() - last);
    schedule(remaining);
    return clearTimers;
  }, [schedule, clearTimers, timeoutMs]);

  // Activity listeners (mousemove throttled to once per 5s)
  useEffect(() => {
    const events = ["mousedown", "keydown", "scroll", "touchstart", "mousemove"];
    let lastMove = 0;
    const handler = (e: Event) => {
      if (e.type === "mousemove") {
        const now = Date.now();
        if (now - lastMove < 5000) return;
        lastMove = now;
      }
      recordActivity();
    };
    events.forEach((ev) => window.addEventListener(ev, handler, { passive: true }));
    return () => events.forEach((ev) => window.removeEventListener(ev, handler));
  }, [recordActivity]);

  // If a tab is hidden for longer than the timeout, sign out the moment it
  // becomes visible again (timers are throttled in background tabs)
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState !== "visible") return;
      let last = Date.now();
      try {
        const stored = sessionStorage.getItem(STORAGE_KEY);
        if (stored) last = parseInt(stored, 10) || Date.now();
      } catch {}
      const remaining = timeoutMs - (Date.now() - last);
      if (remaining <= 0) idleRef.current();
      else schedule(remaining);
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [schedule, timeoutMs]);

  return { showWarning, stayActive: recordActivity };
}

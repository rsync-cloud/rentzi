"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const ACTIVITY_KEY = "__ferndrive_last_activity";
const SIGNOUT_KEY = "__ferndrive_idle_signout_at";
const CHANNEL_NAME = "__ferndrive_idle_channel";

function readLastActivity(): number {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    const parsed = raw ? parseInt(raw, 10) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  } catch {}
  return Date.now();
}

function writeLastActivity(ts: number) {
  try {
    localStorage.setItem(ACTIVITY_KEY, String(ts));
  } catch {}
}

export function broadcastIdleSignOut() {
  const now = Date.now();
  try {
    localStorage.removeItem(ACTIVITY_KEY);
    localStorage.setItem(SIGNOUT_KEY, String(now));
  } catch {}
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "signout", ts: now });
      ch.close();
    }
  } catch {}
}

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
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleRef = useRef(onIdle);
  idleRef.current = onIdle;

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (warningRef.current) {
      clearTimeout(warningRef.current);
      warningRef.current = null;
    }
  }, []);

  const syncWithStoredActivity = useCallback(() => {
    clearTimers();
    const last = readLastActivity();
    const remainingMs = timeoutMs - (Date.now() - last);
    if (remainingMs <= 0) {
      setShowWarning(false);
      idleRef.current();
      return;
    }
    const warningDelay = Math.max(0, remainingMs - warningMs);
    setShowWarning(remainingMs <= warningMs);
    if (remainingMs > warningMs) {
      warningRef.current = setTimeout(() => setShowWarning(true), warningDelay);
    }
    timeoutRef.current = setTimeout(() => idleRef.current(), remainingMs);
  }, [clearTimers, timeoutMs, warningMs]);

  const recordActivity = useCallback(
    (emitBroadcast = true) => {
      const now = Date.now();
      writeLastActivity(now);
      if (emitBroadcast) {
        try {
          if (typeof BroadcastChannel !== "undefined") {
            const ch = new BroadcastChannel(CHANNEL_NAME);
            ch.postMessage({ type: "activity", ts: now });
            ch.close();
          }
        } catch {}
      }
      syncWithStoredActivity();
    },
    [syncWithStoredActivity],
  );

  // Initialize shared timestamp on mount & schedule timer
  useEffect(() => {
    try {
      const existing = localStorage.getItem(ACTIVITY_KEY);
      if (!existing) {
        writeLastActivity(Date.now());
      }
    } catch {}
    syncWithStoredActivity();
    return clearTimers;
  }, [syncWithStoredActivity, clearTimers]);

  // Listen to user events in the current tab
  useEffect(() => {
    const events = ["mousedown", "keydown", "scroll", "touchstart", "mousemove"];
    let lastMove = 0;
    const handler = (e: Event) => {
      if (e.type === "mousemove") {
        const now = Date.now();
        if (now - lastMove < 5000) return;
        lastMove = now;
      }
      recordActivity(true);
    };
    events.forEach((ev) => window.addEventListener(ev, handler, { passive: true }));
    return () => events.forEach((ev) => window.removeEventListener(ev, handler));
  }, [recordActivity]);

  // Cross-tab sync via storage event & BroadcastChannel
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === ACTIVITY_KEY) {
        syncWithStoredActivity();
      } else if (e.key === SIGNOUT_KEY && e.newValue) {
        clearTimers();
        setShowWarning(false);
        idleRef.current();
      }
    }
    window.addEventListener("storage", onStorage);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (msg) => {
          if (msg?.data?.type === "activity") {
            syncWithStoredActivity();
          } else if (msg?.data?.type === "signout") {
            clearTimers();
            setShowWarning(false);
            idleRef.current();
          }
        };
      }
    } catch {}

    return () => {
      window.removeEventListener("storage", onStorage);
      channel?.close();
    };
  }, [syncWithStoredActivity, clearTimers]);

  // Recalculate when switching back to a previously hidden tab
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState !== "visible") return;
      syncWithStoredActivity();
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [syncWithStoredActivity]);

  return { showWarning, stayActive: () => recordActivity(true) };
}

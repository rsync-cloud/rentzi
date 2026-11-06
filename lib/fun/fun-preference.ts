"use client";

import { useEffect, useState } from "react";

const KEY = "fd_fun_mode";

export function useFunMode() {
  const [enabled, setEnabled] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(KEY) === "1");
    } catch {
      // localStorage disabled - default off
    }
    setHydrated(true);
  }, []);

  // Apply cursor class on <body> when enabled
  useEffect(() => {
    if (!hydrated) return;
    if (typeof document === "undefined") return;
    if (enabled) {
      document.body.classList.add("fun-mode-car-cursor");
    } else {
      document.body.classList.remove("fun-mode-car-cursor");
    }
  }, [enabled, hydrated]);

  function toggle() {
    setEnabled((v) => {
      const next = !v;
      try {
        localStorage.setItem(KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  return { enabled, hydrated, toggle };
}

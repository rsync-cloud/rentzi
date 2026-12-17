"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const CONSENT_KEY = "rentzi_cookie_consent";
type ConsentValue = "all" | "essential";

function persistConsent(value: ConsentValue) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // ignore storage errors in restricted browsing modes
  }
  document.cookie = `${CONSENT_KEY}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
  window.dispatchEvent(
    new CustomEvent("rentzi:cookie-consent", { detail: { value } }),
  );
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      const hasCookie = document.cookie.includes(`${CONSENT_KEY}=`);
      if (!saved && !hasCookie) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const choose = (value: ConsentValue) => {
    persistConsent(value);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-3xl rounded-xl border border-fog bg-white p-4 shadow-xl md:inset-x-6 md:bottom-6 md:p-5"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink">Cookie preferences</p>
          <p className="text-xs leading-relaxed text-stone">
            We use essential cookies to keep you signed in and preserve your
            booking details. With your permission, we also use optional cookies
            for analytics and site improvements. Read our{" "}
            <Link
              href="/privacy"
              className="font-medium text-rust underline underline-offset-2 hover:text-ink"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => choose("essential")}
            className="rounded-lg border border-fog bg-paper px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-stone hover:bg-bone"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={() => choose("all")}
            className="rounded-lg bg-bush px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

const FRIENDLY: Record<string, string> = {
  access_denied: "This password reset link has already been used or has expired.",
  otp_expired: "This password reset link has already been used or has expired.",
  link_expired: "This password reset link has already been used or has expired.",
  missing_code: "This link is invalid. Please request a new password reset.",
  "email link is invalid or has expired":
    "This password reset link has already been used or has expired.",
  "pkce code verifier not found in storage":
    "This link was opened in a different browser. Open it in the same browser where you requested it.",
};

function matchFriendly(text: string | null): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const [key, msg] of Object.entries(FRIENDLY)) {
    if (lower === key || lower.includes(key)) return msg;
  }
  return text;
}

export function AuthErrorBanner() {
  const searchParams = useSearchParams();
  const [hash, setHash] = useState<{ code: string | null; desc: string | null }>({
    code: null,
    desc: null,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const h = window.location.hash.slice(1);
    if (!h) return;
    const p = new URLSearchParams(h);
    setHash({
      code: p.get("error_code") ?? p.get("error"),
      desc: p.get("error_description"),
    });
  }, []);

  const queryError = searchParams.get("error");
  const queryCode = searchParams.get("error_code");
  const code = hash.code ?? queryCode;
  const raw = hash.desc ?? queryError;

  if (!code && !raw) return null;

  const msg = matchFriendly(code) ?? matchFriendly(raw) ?? raw;
  if (!msg) return null;

  const isExpired =
    code === "otp_expired" ||
    code === "access_denied" ||
    (raw && raw.toLowerCase().includes("expired")) ||
    (raw && raw.toLowerCase().includes("access_denied"));

  return (
    <div className="rounded-sm border border-warning/40 bg-warning/5 p-4 text-sm">
      <p className="font-medium text-warning">{msg}</p>
      {isExpired && (
        <p className="mt-2">
          <Link href="/forgot-password" className="text-rust hover:underline">
            Request a new link
          </Link>
        </p>
      )}
    </div>
  );
}
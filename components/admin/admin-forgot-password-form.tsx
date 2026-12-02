"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { requestAdminPasswordReset } from "@/app/(admin)/admin/login/forgot-actions";

export function AdminForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const res = await requestAdminPasswordReset(email);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setStatus("sent");
      } catch {
        setError("Unable to send reset link right now. Please try again.");
      }
    });
  }

  if (status === "sent") {
    return (
      <div className="rounded-3xl border border-fog bg-white p-6 shadow-sm sm:p-8">
        <div className="border-b border-fog pb-4">
          <p className="eyebrow text-emerald-700">RESET LINK SENT</p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
            Check your inbox
          </h2>
        </div>
        <p className="mt-4 text-sm text-stone">
          If <strong className="font-semibold text-ink">{email}</strong> is a registered staff account, we&apos;ve sent a password reset link. The link expires in 1 hour.
        </p>
        <p className="mt-3 text-xs text-stone">
          Didn&apos;t receive it? Check your spam folder, or{" "}
          <button
            type="button"
            onClick={() => {
              setStatus("idle");
              setEmail("");
            }}
            className="font-semibold text-rust hover:underline"
          >
            try a different email
          </button>
          .
        </p>
        <div className="mt-6 border-t border-fog pt-4 text-center text-xs">
          <Link href="/admin/login" className="font-medium text-stone hover:text-rust hover:underline">
            &larr; Back to admin sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-fog bg-white p-6 shadow-sm sm:p-8">
      <div className="border-b border-fog pb-5">
        <p className="eyebrow text-rust">STAFF ACCOUNT RECOVERY</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
          Reset admin password
        </h1>
        <p className="mt-1 text-xs text-stone">
          Enter your staff email address and we&apos;ll send a one-time recovery link if the account exists.
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-stone">
            Work email <span className="text-rust">*</span>
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@ferndrive.co.nz"
            autoComplete="email"
            disabled={pending}
            className="w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25 disabled:opacity-60"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-950"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-full bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {pending ? "Sending reset link..." : "Send reset link"}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between border-t border-fog pt-4 text-xs">
        <Link href="/admin/login" className="font-medium text-stone hover:text-rust hover:underline">
          &larr; Back to admin sign in
        </Link>
        <Link href="/" className="font-medium text-stone hover:text-ink hover:underline">
          Storefront &rarr;
        </Link>
      </div>
    </div>
  );
}

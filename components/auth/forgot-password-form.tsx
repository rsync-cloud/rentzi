"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function ForgotPasswordForm({
  initialExpired = false,
}: {
  initialExpired?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });
    setPending(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-sm border border-success/40 bg-success/5 p-4 text-sm">
        <p className="font-medium text-success">Check your email</p>
        <p className="mt-1 text-stone">
          If <strong>{email}</strong> matches an account, we&apos;ve sent a reset link.
        </p>
        <p className="mt-2 text-xs text-stone">
          The link expires in 5 minutes and can only be used once.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {initialExpired && (
        <div className="rounded-sm border border-warning/40 bg-warning/5 p-3 text-xs text-warning">
          That reset link was already used or has expired. Enter your email to
          request a new one.
        </div>
      )}
      <div>
        <label htmlFor="email" className="mb-1 block text-xs font-medium text-stone">
          Email <span className="text-rust">*</span>
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>
      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}
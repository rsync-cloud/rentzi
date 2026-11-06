"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PasswordField } from "./password-field";
import { newPasswordSchema, scoreStrength } from "@/lib/validations/password";

function SignupFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Honor ?next= so a signup started mid-booking returns to the same
  // booking step. Fallback to /account/welcome for organic signups from
  // /signup with no context.
  const next = params.get("next") ?? "/account/welcome";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = newPasswordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Password does not meet requirements.");
      return;
    }
    if (scoreStrength(password).score < 2) {
      setError("Please choose a stronger password.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    setPending(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) { setError(error.message); setPending(false); return; }
    if (data.session) { router.push(next); router.refresh(); return; }
    setSent(true); setPending(false);
  }

  if (sent) {
    return (
      <div className="rounded-sm border border-success/40 bg-success/5 p-4 text-sm">
        <p className="font-medium text-success">Check your email</p>
        <p className="mt-1 text-stone">
          We sent a verification link to <strong>{email}</strong>. Click it to finish
          creating your account.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-xs font-medium text-stone">
          Email <span className="text-rust">*</span>
        </label>
        <input
          id="email" type="email" required value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>

      <PasswordField id="password" name="password" label="Password" value={password} onChange={setPassword} />
      <PasswordField id="confirm" name="confirm" label="Confirm password" value={confirm} onChange={setConfirm} showMeter={false} />

      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>
      )}

      <div className="rounded-sm border border-fog bg-bone p-3">
        <p className="text-xs font-medium text-ink">With an account you get:</p>
        <ul className="mt-1.5 space-y-1 text-xs text-stone">
          <li>- All bookings in one place</li>
          <li>- Saved driver details for faster checkout</li>
          <li>- Self-service cancellation and document upload</li>
        </ul>
      </div>

      <button
        type="submit" disabled={pending}
        className="w-full rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Creating account..." : "Create account"}
      </button>

      <p className="text-[11px] leading-relaxed text-stone">
        By creating an account you agree to our{" "}
        <a href="/terms" className="text-rust hover:underline">terms</a> and{" "}
        <a href="/privacy" className="text-rust hover:underline">privacy policy</a>.
        You can also book as a guest - an account just keeps your bookings together.
      </p>
    </form>
  );
}

export function SignupForm() {
  return (
    <Suspense fallback={<div className="min-h-96" />}>
      <SignupFormInner />
    </Suspense>
  );
}

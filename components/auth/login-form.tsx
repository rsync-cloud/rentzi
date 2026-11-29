"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthErrorBanner } from "./auth-error-banner";

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/account";
  const wasIdle = params.get("reason") === "idle";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function clearField(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const nextMap = { ...prev };
      delete nextMap[key];
      return nextMap;
    });
    setServerError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const errs: Record<string, string> = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errs.email = "Email is required.";
    } else if (!isValidEmail(trimmedEmail)) {
      errs.email = "Enter a valid email address (e.g. name@example.com).";
    }

    if (!password) {
      errs.password = "Password is required.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });
    if (error) {
      setServerError(error.message);
      setPending(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <Suspense fallback={null}>
        <AuthErrorBanner />
      </Suspense>

      {wasIdle && (
        <p className="rounded-xl border border-info/40 bg-info/5 px-3.5 py-2.5 text-xs text-info">
          You were signed out due to inactivity. Sign in again to continue.
        </p>
      )}

      <div>
        <label
          htmlFor="email"
          className="mb-1.5 block text-xs font-medium text-stone"
        >
          Email <span className="text-rust">*</span>
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearField("email");
          }}
          placeholder="name@example.com"
          autoComplete="email"
          className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            fieldErrors.email
              ? "border-error focus:border-error focus:ring-error/25"
              : "border-fog focus:border-rust focus:ring-rust/25"
          }`}
        />
        {fieldErrors.email && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label
            htmlFor="password"
            className="block text-xs font-medium text-stone"
          >
            Password <span className="text-rust">*</span>
          </label>
          <a
            href="/forgot-password"
            className="text-xs font-medium text-rust hover:underline"
          >
            Forgot Password?
          </a>
        </div>
        <input
          id="password"
          type="password"
          required
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearField("password");
          }}
          autoComplete="current-password"
          className={`w-full rounded-xl border bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            fieldErrors.password
              ? "border-error focus:border-error focus:ring-error/25"
              : "border-fog focus:border-rust focus:ring-rust/25"
          }`}
        />
        {fieldErrors.password && (
          <p role="alert" className="mt-1 text-xs font-medium text-error">
            {fieldErrors.password}
          </p>
        )}
      </div>

      {serverError && (
        <p
          role="alert"
          className="rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
        >
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-rust px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}

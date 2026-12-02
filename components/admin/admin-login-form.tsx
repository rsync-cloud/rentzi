"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { adminLogin } from "@/app/(admin)/admin/login/actions";

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const res = await adminLogin(email, password);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.push("/admin");
        router.refresh();
      } catch {
        setError("Unable to sign in right now. Please try again.");
      }
    });
  }

  return (
    <div className="rounded-3xl border border-fog bg-white p-6 shadow-sm sm:p-8">
      <div className="border-b border-fog pb-5">
        <p className="eyebrow text-rust">STAFF PORTAL</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
          Sign in to FernDrive Admin
        </h1>
        <p className="mt-1 text-xs text-stone">
          Authorized staff accounts only. Fleet, bookings, and settings are audit-logged.
        </p>
      </div>

      {reason === "idle" && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950"
        >
          You were signed out due to inactivity. Sign in again to resume your session.
        </div>
      )}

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

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="password" className="block text-xs font-semibold text-stone">
              Password <span className="text-rust">*</span>
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              disabled={pending}
              className="text-[11px] font-semibold text-stone hover:text-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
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
          {pending ? "Signing in..." : "Sign in to admin"}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between border-t border-fog pt-4 text-xs">
        <Link href="/admin/forgot-password" className="font-medium text-stone hover:text-rust hover:underline">
          Forgot password?
        </Link>
        <Link href="/" className="font-medium text-stone hover:text-ink hover:underline">
          Back to storefront &rarr;
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminLogin } from "@/app/(admin)/admin/login/actions";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await adminLogin(email, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push("/admin");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="rounded-sm border border-fog bg-white p-6">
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
          disabled={pending}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
        />
      </div>

      <div className="mt-4">
        <label htmlFor="password" className="mb-1 block text-xs font-medium text-stone">
          Password <span className="text-rust">*</span>
        </label>
        <input
          id="password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          disabled={pending}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm disabled:opacity-60"
        />
      </div>

      {error && (
        <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 w-full rounded-sm bg-rust px-4 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>

      <p className="mt-4 text-center text-xs">
        <Link href="/admin/forgot-password" className="text-stone hover:text-rust hover:underline">
          Forgot password?
        </Link>
      </p>
    </form>
  );
}

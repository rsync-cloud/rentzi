"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const ADMIN_ROLES = ["super_admin", "manager", "staff", "read_only"];

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const supabase = createClient();

    // Sign in first
    const { error: signInError, data } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setPending(false);
      return;
    }

    // Check role - must be admin
    try {
      const res = await fetch("/api/auth/role", { cache: "no-store" });
      const body = (await res.json()) as { role?: string | null };

      if (!body.role || !ADMIN_ROLES.includes(body.role)) {
        // Not an admin - sign back out and give a clear message
        await supabase.auth.signOut();
        setError(
          "This account is a customer account, not a staff account. Please use /login.",
        );
        setPending(false);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      await supabase.auth.signOut();
      setError("Could not verify account role. Please try again.");
      setPending(false);
    }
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
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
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
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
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
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

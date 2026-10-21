"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bone px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-sm border border-fog bg-white p-6"
      >
        <p className="eyebrow">FERNDRIVE ADMIN</p>
        <h1 className="mt-3 text-2xl">Sign in</h1>

        <label className="mt-6 block">
          <span className="mb-1 block text-xs font-medium text-stone">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-medium text-stone">Password</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
        </label>

        {error && <p className="mt-3 text-sm text-error">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-sm bg-rust px-4 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>

        <p className="mt-6 text-center text-xs text-stone">
          Staff access only. MFA is required before admin routes unlock.
        </p>
      </form>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ConfirmClient() {
  const router = useRouter();
  const params = useSearchParams();
  const [status, setStatus] = useState<"checking" | "ok" | "error">("checking");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function run() {
      const supabase = createClient();

      // 1. PKCE / token_hash flow (query string)
      const token_hash = params.get("token_hash");
      const type = params.get("type") as "invite" | "signup" | "recovery" | "email" | null;
      const redirect_to = params.get("redirect_to") ?? "/admin/profile/password?first=true";

      if (token_hash && type) {
        const { error } = await supabase.auth.verifyOtp({ token_hash, type });
        if (error) { setError(error.message); setStatus("error"); return; }
        router.replace(redirect_to);
        return;
      }

      // 2. Implicit flow (hash fragment) - default Supabase invite email
      const hash = window.location.hash.replace(/^#/, "");
      if (hash) {
        const h = new URLSearchParams(hash);
        const access_token = h.get("access_token");
        const refresh_token = h.get("refresh_token");
        if (access_token && refresh_token) {
          const { error } = await supabase.auth.setSession({ access_token, refresh_token });
          if (error) { setError(error.message); setStatus("error"); return; }
          // Clear the hash so a refresh doesn't replay a consumed token
          window.history.replaceState(null, "", window.location.pathname);
          router.replace("/admin/profile/password?first=true");
          return;
        }
        if (h.get("error_description")) {
          setError(h.get("error_description")!.replace(/\+/g, " "));
          setStatus("error");
          return;
        }
      }

      setError("No token found in the link.");
      setStatus("error");
    }
    run();
  }, [params, router]);

  if (status === "error") {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <p className="eyebrow">INVITE</p>
        <h1 className="mt-2 text-2xl text-ink">This link can&apos;t be used</h1>
        <p className="mt-3 text-sm text-stone">{error}</p>
        <p className="mt-4 text-xs text-stone">
          Ask your admin to send a fresh invite. Links expire after 1 hour and
          can only be used once.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="eyebrow">INVITE</p>
      <h1 className="mt-2 text-2xl text-ink">Signing you in...</h1>
    </div>
  );
}

import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        path: "/",
        sameSite: "lax",
        // Secure only on real HTTPS domains, not localhost
        secure:
          typeof window !== "undefined" &&
          !window.location.hostname.includes("localhost") &&
          window.location.protocol === "https:",
        // 5 min default is short; extend to 15 min to give users time
        // to click the reset email without PKCE verifier expiring
        maxAge: 15 * 60,
      },
    },
  );
}

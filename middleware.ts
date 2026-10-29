import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

function isAdminHost(host: string | null): boolean {
  if (!host) return false;
  return host.split(":")[0].startsWith("admin.");
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isMfaExempt(pathname: string): boolean {
  return (
    pathname === "/admin/login" ||
    pathname === "/admin/mfa" ||
    pathname.startsWith("/admin/mfa/") ||
    pathname === "/admin/profile/mfa" ||
    pathname.startsWith("/admin/profile/mfa/")
  );
}

export async function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const host = request.headers.get("host");
  const isDev = process.env.NODE_ENV === "development";

  // 1. Rewrite admin subdomain to /admin
  if (isAdminHost(host) && !isAdminPath(url.pathname)) {
    const rewriteUrl = url.clone();
    rewriteUrl.pathname = `/admin${url.pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  // 2. Block direct /admin on the main domain in production
  if (!isDev && isAdminPath(url.pathname) && !isAdminHost(host)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 3. Refresh Supabase session
  const { supabaseResponse, user } = await updateSession(request);

  // 4. Require auth for /admin (except login)
  if (isAdminPath(url.pathname) && url.pathname !== "/admin/login" && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    return NextResponse.redirect(loginUrl);
  }

  // 4b. Require auth for /account/*
  if (url.pathname.startsWith("/account") && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", url.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 4c. Logged-in users shouldn't see /login or /signup
  if (user && (url.pathname === "/login" || url.pathname === "/signup")) {
    return NextResponse.redirect(new URL("/account", request.url));
  }

  // 5. If user has MFA enrolled, require aal2 (except on MFA pages)
  if (user && isAdminPath(url.pathname) && !isMfaExempt(url.pathname)) {
    const hasVerified = (user.factors ?? []).some((f) => f.status === "verified");
    if (hasVerified) {
      // Assay level is stored on the session JWT - `getAuthenticatorAssuranceLevel` reads it
      const { createServerClient } = await import("@supabase/ssr");
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll: () => request.cookies.getAll(),
            setAll: () => {},
          },
        },
      );
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel !== "aal2") {
        const mfaUrl = request.nextUrl.clone();
        mfaUrl.pathname = "/admin/mfa";
        mfaUrl.searchParams.set("next", url.pathname);
        return NextResponse.redirect(mfaUrl);
      }
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

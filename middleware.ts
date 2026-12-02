import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

function isAdminHost(host: string | null): boolean {
  if (!host) return false;
  return host.split(":")[0].startsWith("admin.");
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isPublicAdminAuth(pathname: string): boolean {
  return (
    pathname === "/admin/login" ||
    pathname === "/admin/forgot-password"
  );
}

function shouldSkipAdminRewrite(pathname: string): boolean {
  // Paths that exist at the app root and must not be prefixed with /admin
  // when accessed via the admin subdomain.
  return (
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/api/") ||
    pathname === "/reset-password" ||
    pathname.startsWith("/reset-password/") ||
    pathname === "/opengraph-image" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/favicon.ico"
  );
}

function isMfaExempt(pathname: string): boolean {
  return (
    isPublicAdminAuth(pathname) ||
    pathname === "/admin/mfa" ||
    pathname.startsWith("/admin/mfa/") ||
    pathname === "/admin/profile/mfa" ||
    pathname.startsWith("/admin/profile/mfa/")
  );
}

function getRequestCountry(request: NextRequest): string | null {
  const raw =
    request.headers.get("x-vercel-ip-country") ??
    request.headers.get("cf-ipcountry") ??
    null;
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (!code || code === "XX" || code === "T1") return null;
  return code;
}

function isCountryAllowedForAdmin(request: NextRequest): boolean {
  const country = getRequestCountry(request);
  if (!country) return true;

  const blockedRaw = process.env.ADMIN_BLOCKED_COUNTRIES ?? "";
  const blocked = new Set(
    blockedRaw
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean),
  );
  if (blocked.has(country)) return false;

  const allowedRaw = process.env.ADMIN_ALLOWED_COUNTRIES ?? "";
  const allowed = new Set(
    allowedRaw
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean),
  );
  if (allowed.size > 0 && !allowed.has(country)) return false;

  return true;
}

export async function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const host = request.headers.get("host");
  const isDev = process.env.NODE_ENV === "development";
  // STAGING: when true, /admin/* is accessible on the apex host (no admin
  // subdomain needed). Used for staging on .vercel.app URLs. Must be
  // unset or "false" in production.
  const isStaging = process.env.STAGING_MODE === "true";

  // 0. Optional country allowlist / blocklist for /admin routes
  if (isAdminPath(url.pathname) && !isCountryAllowedForAdmin(request)) {
    return new NextResponse("Access restricted by region.", { status: 403 });
  }

  // 1. Rewrite admin subdomain paths to /admin/* (except app-root paths
  //    like /auth/callback, /reset-password, /api/*)
  if (
    isAdminHost(host) &&
    !isAdminPath(url.pathname) &&
    !shouldSkipAdminRewrite(url.pathname)
  ) {
    const rewriteUrl = url.clone();
    rewriteUrl.pathname = `/admin${url.pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  // 2. Block direct /admin on main domain in production
  //    (skipped in staging mode so /admin works on .vercel.app)
  if (!isDev && !isStaging && isAdminPath(url.pathname) && !isAdminHost(host)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 3. Refresh Supabase session (with stale-token recovery)
  let supabaseResponse: NextResponse = NextResponse.next({ request });
  let user: Awaited<ReturnType<typeof updateSession>>["user"] = null;
  try {
    const result = await updateSession(request);
    supabaseResponse = result.supabaseResponse;
    user = result.user;
  } catch (e) {
    // Stale or invalid refresh token - clear auth cookies and treat as logged out
    console.warn(
      "[middleware] session refresh failed, clearing:",
      (e as Error).message,
    );
    request.cookies.getAll().forEach((cookie) => {
      if (
        cookie.name.startsWith("sb-") &&
        cookie.name.includes("auth-token")
      ) {
        supabaseResponse.cookies.delete(cookie.name);
      }
    });
  }

  // 4. Require auth for /admin (except public auth pages)
  if (isAdminPath(url.pathname) && !isPublicAdminAuth(url.pathname) && !user) {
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

  // 5. MFA enforcement for admin
  if (user && isAdminPath(url.pathname) && !isMfaExempt(url.pathname)) {
    const hasVerified = (user.factors ?? []).some(
      (f) => f.status === "verified",
    );
    if (hasVerified) {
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
      const { data: aal } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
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

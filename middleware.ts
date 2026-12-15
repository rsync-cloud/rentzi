import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "rentzi_session";

function isAdminHost(host: string | null): boolean {
  if (!host) return false;
  return host.split(":")[0].startsWith("admin.");
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isPublicAdminAuth(pathname: string): boolean {
  return pathname === "/admin/login" || pathname === "/admin/forgot-password";
}

function shouldSkipAdminRewrite(pathname: string): boolean {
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

function getRequestCountry(request: NextRequest): string | null {
  const raw =
    request.headers.get("cf-ipcountry") ??
    request.headers.get("x-vercel-ip-country") ??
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
  const isStaging = process.env.STAGING_MODE === "true";

  if (isAdminPath(url.pathname) && !isCountryAllowedForAdmin(request)) {
    return new NextResponse("Access restricted by region.", { status: 403 });
  }

  if (
    isAdminHost(host) &&
    !isAdminPath(url.pathname) &&
    !shouldSkipAdminRewrite(url.pathname)
  ) {
    const rewriteUrl = url.clone();
    rewriteUrl.pathname = `/admin${url.pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  if (!isDev && !isStaging && isAdminPath(url.pathname) && !isAdminHost(host)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (isAdminPath(url.pathname) && !isPublicAdminAuth(url.pathname) && !hasSessionCookie) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    return NextResponse.redirect(loginUrl);
  }

  if (url.pathname.startsWith("/account") && !hasSessionCookie) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", url.pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSessionCookie && (url.pathname === "/login" || url.pathname === "/signup")) {
    return NextResponse.redirect(new URL("/account", request.url));
  }

  return NextResponse.next({ request });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

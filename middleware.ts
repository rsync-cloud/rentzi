import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

function isAdminHost(host: string | null): boolean {
  if (!host) return false;
  return host.split(":")[0].startsWith("admin.");
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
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

  // 3. Refresh the Supabase session
  const { supabaseResponse, user } = await updateSession(request);

  // 4. Protect admin routes (except /admin/login)
  const isLogin = url.pathname === "/admin/login";
  if (isAdminPath(url.pathname) && !isLogin && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/admin/login";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

function requestOrigin(request: NextRequest): string {
  // Build the origin from the actual Host header, not request.url.
  // In Next.js route handlers, request.url is normalized to the internal
  // base URL (localhost:3000) and loses the incoming Host header.
  // This breaks redirects when the caller is admin.localhost:3000 or
  // admin.ferndrive.co.nz - the cookie is on the wrong host.
  const host = request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  if (!host) {
    return request.nextUrl.origin;
  }
  return `${proto}://${host}`;
}

export async function GET(request: NextRequest) {
  const origin = requestOrigin(request);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/account";
  const errorParam = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  if (errorParam) {
    const msg = errorDescription ?? errorParam;
    console.warn("[auth/callback] supabase error:", errorParam, msg);

    const lower = msg.toLowerCase();
    if (
      lower.includes("expired") ||
      lower.includes("otp") ||
      lower.includes("already") ||
      errorParam === "access_denied"
    ) {
      return NextResponse.redirect(new URL("/forgot-password?expired=1", origin));
    }

    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(msg)}`, origin),
    );
  }

  if (!code) {
    return NextResponse.redirect(new URL("/forgot-password?expired=1", origin));
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        },
      },
    },
  );

  const { error, data } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const lower = error.message.toLowerCase();
    if (
      lower.includes("verifier") ||
      lower.includes("expired") ||
      lower.includes("invalid")
    ) {
      return NextResponse.redirect(new URL("/forgot-password?expired=1", origin));
    }
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(error.message)}`, origin),
    );
  }

  if (data.user?.email) {
    await prisma.profile.upsert({
      where: { id: data.user.id },
      update: {},
      create: {
        id: data.user.id,
        email: data.user.email,
        role: "customer",
      },
    });
  }

  return NextResponse.redirect(new URL(next, origin));
}
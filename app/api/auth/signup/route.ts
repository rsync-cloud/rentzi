import { NextResponse, type NextRequest } from "next/server";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { hashPassword, randomHex, sha256Hex } from "@/lib/auth/crypto";
import { newPasswordSchema } from "@/lib/validations/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function resolveAppOrigin(req: NextRequest): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
  if (configured && !configured.includes("localhost") && !configured.includes("127.0.0.1")) {
    return configured;
  }
  const reqOrigin = req.nextUrl.origin;
  if (reqOrigin && !reqOrigin.includes("localhost") && !reqOrigin.includes("127.0.0.1")) {
    return reqOrigin;
  }
  return configured || reqOrigin || "https://rentzi.co.nz";
}

function buildVerificationEmailHtml(args: { email: string; verifyUrl: string }): string {
  return `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:620px;margin:0 auto;background:#F7F4EE;padding:32px;color:#1C1B18">
      <div style="border-bottom:2px solid #2A4D3A;padding-bottom:14px;margin-bottom:20px">
        <p style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#B8542A;margin:0 0 4px;font-weight:600">RENTZI · NEW ZEALAND VEHICLE RENTAL</p>
        <h1 style="font-family:Georgia,serif;font-size:24px;margin:0;color:#1C1B18">Verify Your Rentzi Account</h1>
      </div>

      <p style="color:#4F4B43;line-height:1.65;margin:0 0 16px;font-size:14px">
        Kia ora,<br/>
        Thanks for creating an account with <strong>${args.email}</strong>. Please verify your email address to activate your account and sign in to manage your bookings.
      </p>

      <div style="background:#FFFFFF;border:1px solid #D6D2C7;padding:18px;margin:20px 0">
        <p style="margin:0 0 14px;font-size:13px;color:#6E695F">
          This verification link expires in <strong>24 hours</strong>.
        </p>
        <a href="${args.verifyUrl}" style="display:inline-block;background:#B8542A;color:#FFFFFF;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:600;font-size:14px">
          Verify Email &amp; Sign In
        </a>
      </div>

      <p style="color:#6E695F;font-size:12px;line-height:1.6;margin:20px 0 0;border-top:1px solid #D6D2C7;padding-top:14px">
        Need help? Reply to this email or contact our Auckland (09 555 0100) or Hamilton (07 555 0200) branches. If you did not request this account, you can safely ignore this email.
      </p>
    </div>
  `;
}

export async function POST(req: NextRequest) {
  try {
    const ip = await getClientIp(req.headers);
    const limit = await checkRateLimit(`auth-signup:${ip}`, 10, 900_000);
    if (!limit.ok) {
      return NextResponse.json({ error: "Too many sign-up attempts. Try again shortly." }, { status: 429 });
    }

    const body = (await req.json().catch(() => null)) as { email?: string; password?: string; next?: string } | null;
    const email = (body?.email ?? "").trim().toLowerCase();
    const password = body?.password ?? "";
    const nextPath = body?.next && body.next.startsWith("/") ? body.next : "/account/welcome";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const pwCheck = newPasswordSchema.safeParse(password);
    if (!pwCheck.success) {
      return NextResponse.json(
        { error: pwCheck.error.issues[0]?.message ?? "Password does not meet requirements." },
        { status: 400 },
      );
    }

    const existing = await prisma.profile.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const profile = await prisma.profile.create({
      data: { email, passwordHash, role: "customer" },
      select: { id: true, email: true, role: true },
    });

    const rawToken = randomHex(24);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.authToken.create({
      data: {
        userId: profile.id,
        email: profile.email,
        tokenHash,
        purpose: "email_verify",
        expiresAt,
      },
    });

    const origin = resolveAppOrigin(req);
    const verifyUrl = `${origin}/api/auth/verify-email?token=${encodeURIComponent(rawToken)}&next=${encodeURIComponent(nextPath)}`;

    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || process.env.EMAIL_FROM || "Rentzi <noreply@rentzi.co.nz>",
        to: profile.email,
        subject: "Verify your Rentzi account",
        html: buildVerificationEmailHtml({ email: profile.email, verifyUrl }),
      });
    }

    return NextResponse.json({ ok: true, requiresVerification: true, email: profile.email });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Account creation failed." },
      { status: 500 },
    );
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, sha256Hex } from "@/lib/auth/crypto";
import { newPasswordSchema } from "@/lib/validations/password";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null) as { token?: string; password?: string } | null;
    const token = (body?.token ?? "").trim();
    const password = body?.password ?? "";

    if (!token) {
      return NextResponse.json({ error: "Reset token is missing or invalid." }, { status: 400 });
    }

    const pwCheck = newPasswordSchema.safeParse(password);
    if (!pwCheck.success) {
      return NextResponse.json(
        { error: pwCheck.error.issues[0]?.message ?? "Password does not meet requirements." },
        { status: 400 },
      );
    }

    const tokenHash = await sha256Hex(token);
    const record = await prisma.authToken.findUnique({
      where: { tokenHash },
    });

    if (
      !record ||
      record.purpose !== "password_reset" ||
      record.usedAt ||
      record.expiresAt.getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "This reset link has expired or already been used." },
        { status: 400 },
      );
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.profile.update({
        where: { email: record.email },
        data: { passwordHash },
      }),
      prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not reset password." },
      { status: 500 },
    );
  }
}

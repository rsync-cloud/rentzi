import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { hmacSha256Hex, randomHex, sha256Hex, timingSafeEqualStr } from "./crypto";

export const SESSION_COOKIE_NAME = "rentzi_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type SessionUser = {
  id: string;
  email: string;
  role: string;
  mfaLevel: "aal1" | "aal2";
  sessionId: string;
};

async function signCookieValue(rawToken: string): Promise<string> {
  const sig = await hmacSha256Hex(`session:${rawToken}`);
  return `${rawToken}.${sig}`;
}

async function verifyCookieValue(signedVal: string): Promise<string | null> {
  const dotIdx = signedVal.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const rawToken = signedVal.slice(0, dotIdx);
  const providedSig = signedVal.slice(dotIdx + 1);
  const expectedSig = await hmacSha256Hex(`session:${rawToken}`);
  if (!timingSafeEqualStr(providedSig, expectedSig)) return null;
  return rawToken;
}

export async function createSessionForUser(params: {
  userId: string;
  mfaLevel?: "aal1" | "aal2";
  userAgent?: string | null;
  ipAddress?: string | null;
}): Promise<{ token: string; signedCookie: string; expiresAt: Date }> {
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.authSession.create({
    data: {
      userId: params.userId,
      tokenHash,
      mfaLevel: params.mfaLevel ?? "aal1",
      userAgent: params.userAgent ?? null,
      ipAddress: params.ipAddress ?? null,
      expiresAt,
    },
  });

  const signedCookie = await signCookieValue(rawToken);
  return { token: rawToken, signedCookie, expiresAt };
}

export async function setSessionCookie(signedCookie: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, signedCookie, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export const getActiveSession = cache(async (): Promise<SessionUser | null> => {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawCookie) return null;

    const rawToken = await verifyCookieValue(rawCookie);
    if (!rawToken) return null;

    const tokenHash = await sha256Hex(rawToken);
    const session = await prisma.authSession.findUnique({
      where: { tokenHash },
      include: {
        user: { select: { id: true, email: true, role: true, deletedAt: true } },
      },
    });

    if (!session || !session.user || session.user.deletedAt) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      await prisma.authSession.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }

    return {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role,
      mfaLevel: session.mfaLevel === "aal2" ? "aal2" : "aal1",
      sessionId: session.id,
    };
  } catch {
    return null;
  }
});

export async function revokeCurrentSession(): Promise<void> {
  const current = await getActiveSession();
  if (current?.sessionId) {
    await prisma.authSession.delete({ where: { id: current.sessionId } }).catch(() => {});
  }
  await clearSessionCookie();
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await prisma.authSession.deleteMany({ where: { userId } });
  await clearSessionCookie();
}

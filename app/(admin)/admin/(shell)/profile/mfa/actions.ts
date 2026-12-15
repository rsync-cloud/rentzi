"use server";

import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/auth/session";
import {
  buildTotpOtpauthUri,
  generateTotpSecretBase32,
  sealSecret,
  unsealSecret,
  verifyTotpCode,
} from "@/lib/auth/totp";

export async function startMfaEnrolment(): Promise<
  | { ok: true; factorId: string; qr: string; secret: string }
  | { ok: false; error: string }
> {
  const session = await getActiveSession();
  if (!session) return { ok: false, error: "Session expired." };

  const secret = generateTotpSecretBase32();
  const secretEnc = await sealSecret(secret);

  const factor = await prisma.mfaFactor.create({
    data: {
      userId: session.id,
      friendlyId: "Authenticator app",
      secretEnc,
      verified: false,
    },
  });

  const otpauth = buildTotpOtpauthUri(session.email, secret);
  return {
    ok: true,
    factorId: factor.id,
    qr: otpauth,
    secret,
  };
}

export async function confirmMfaEnrolment(
  factorId: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getActiveSession();
  if (!session) return { ok: false, error: "Session expired." };

  const factor = await prisma.mfaFactor.findFirst({
    where: { id: factorId, userId: session.id },
  });
  if (!factor) return { ok: false, error: "Enrolment factor not found." };

  const secret = await unsealSecret(factor.secretEnc);
  const valid = await verifyTotpCode(secret, code);
  if (!valid) return { ok: false, error: "Invalid authenticator code." };

  await prisma.$transaction([
    prisma.mfaFactor.update({
      where: { id: factor.id },
      data: { verified: true, verifiedAt: new Date() },
    }),
    prisma.staffProfile.updateMany({
      where: { userId: session.id },
      data: { mfaEnabled: true },
    }),
    prisma.authSession.update({
      where: { id: session.sessionId },
      data: { mfaLevel: "aal2" },
    }),
  ]);

  return { ok: true };
}

export async function unenrolMfa(factorId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getActiveSession();
  if (!session) return { ok: false, error: "Session expired." };

  await prisma.mfaFactor.deleteMany({
    where: { id: factorId, userId: session.id },
  });

  const remaining = await prisma.mfaFactor.count({
    where: { userId: session.id, verified: true },
  });
  if (remaining === 0) {
    await prisma.staffProfile.updateMany({
      where: { userId: session.id },
      data: { mfaEnabled: false },
    });
  }

  return { ok: true };
}

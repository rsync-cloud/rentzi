"use server";

import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/auth/session";
import { unsealSecret, verifyTotpCode } from "@/lib/auth/totp";

export async function verifyMfaAction(
  factorId: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getActiveSession();
  if (!session) return { ok: false, error: "Session expired. Please sign in again." };

  const factor = await prisma.mfaFactor.findFirst({
    where: { id: factorId, userId: session.id },
  });
  if (!factor) return { ok: false, error: "MFA factor not found." };

  const secret = await unsealSecret(factor.secretEnc);
  const valid = await verifyTotpCode(secret, code);
  if (!valid) return { ok: false, error: "Invalid authenticator code." };

  await prisma.authSession.update({
    where: { id: session.sessionId },
    data: { mfaLevel: "aal2" },
  });

  return { ok: true };
}

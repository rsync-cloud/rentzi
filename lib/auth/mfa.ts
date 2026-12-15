import { prisma } from "@/lib/prisma";
import { getActiveSession } from "./session";

export type MfaStatus =
  | { state: "not_enrolled" }
  | { state: "enrolled_needs_verification"; factorId: string }
  | { state: "verified" };

export async function getMfaStatus(): Promise<MfaStatus> {
  const session = await getActiveSession();
  if (!session) return { state: "not_enrolled" };
  const factor = await prisma.mfaFactor.findFirst({
    where: { userId: session.id, verified: true },
    select: { id: true },
  });
  if (!factor) return { state: "not_enrolled" };
  if (session.mfaLevel === "aal2") return { state: "verified" };
  return { state: "enrolled_needs_verification", factorId: factor.id };
}

import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "./session";

export type CustomerAuth =
  | {
      ok: true;
      user: { id: string; email: string };
      customer: {
        id: string;
        userId: string;
        firstName: string;
        lastName: string;
        phone: string;
      } | null;
    }
  | { ok: false; reason: "unauthenticated" | "deleted" };

export const getCurrentUser = cache(async () => {
  const session = await getActiveSession();
  if (!session) return null;
  return {
    id: session.id,
    email: session.email,
    role: session.role,
    user_metadata: {} as Record<string, unknown>,
    factors: [] as Array<{ id: string; status: string }>,
  };
});

export const getCurrentProfile = cache(async () => {
  const session = await getActiveSession();
  if (!session) return null;
  const profile = await prisma.profile.findUnique({
    where: { id: session.id },
    select: { id: true, email: true, role: true, deletedAt: true },
  });
  if (!profile || profile.deletedAt) return null;
  return profile;
});

export const requireCustomer = cache(async (): Promise<CustomerAuth> => {
  const session = await getActiveSession();
  if (!session || !session.email) return { ok: false, reason: "unauthenticated" };

  const profile = await prisma.profile.findUnique({
    where: { id: session.id },
    select: { id: true, deletedAt: true },
  });
  if (!profile || profile.deletedAt) return { ok: false, reason: "deleted" };

  const { ensureCustomerRecord } = await import("@/lib/account/ensure-customer");
  const customer = await ensureCustomerRecord(session.id, session.email);

  return {
    ok: true,
    user: { id: session.id, email: session.email },
    customer,
  };
});

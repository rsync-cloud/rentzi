import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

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

import { cache } from "react";

// Per-request memoisation: multiple calls within the same request (e.g. from
// layout AND page) share one result. Without this, both paths run
// ensureCustomerRecord concurrently and one hits the unique constraint.
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
});

export const getCurrentProfile = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;
  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, role: true, deletedAt: true },
  });
  if (!profile || profile.deletedAt) return null;
  return profile;
});

export const requireCustomer = cache(async (): Promise<CustomerAuth> => {
  const user = await getCurrentUser();
  if (!user || !user.email) return { ok: false, reason: "unauthenticated" };

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { id: true, deletedAt: true },
  });
  if (!profile || profile.deletedAt) return { ok: false, reason: "deleted" };

  const { ensureCustomerRecord } = await import("@/lib/account/ensure-customer");
  const customer = await ensureCustomerRecord(user.id, user.email);

  return {
    ok: true,
    user: { id: user.id, email: user.email },
    customer,
  };
});

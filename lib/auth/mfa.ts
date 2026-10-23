import { createClient } from "@/lib/supabase/server";

export type MfaStatus =
  | { state: "not_enrolled" }
  | { state: "enrolled_needs_verification"; factorId: string }
  | { state: "verified" };

export async function getMfaStatus(): Promise<MfaStatus> {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { state: "not_enrolled" };

  const factors = (user.factors ?? []).filter((f) => f.status === "verified");
  if (factors.length === 0) return { state: "not_enrolled" };

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal2") return { state: "verified" };

  return { state: "enrolled_needs_verification", factorId: factors[0].id };
}

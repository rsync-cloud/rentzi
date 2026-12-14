"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

const tierInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Tier name is required.").max(60, "Tier name must be 60 characters or fewer."),
  pricePerDay: z.number().int().min(0, "Daily rate cannot be negative."),
  excess: z.number().int().min(0, "Excess cannot be negative."),
  bond: z.number().int().min(0, "Bond cannot be negative."),
  inclusions: z.array(z.string().trim().min(1)).max(15, "Maximum 15 bullet points per tier."),
  popular: z.boolean(),
  active: z.boolean(),
});

const payloadSchema = z.array(tierInputSchema).min(1, "At least one insurance tier is required.");

export async function saveInsuranceTiersAction(
  rawTiers: z.infer<typeof payloadSchema>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, error: "Super Admin access required." };

  const parsed = payloadSchema.safeParse(rawTiers);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid insurance tier data." };
  }

  const tiers = parsed.data;

  if (!tiers.some((t) => t.active)) {
    return { ok: false, error: "At least one insurance tier must remain active." };
  }

  const seenNames = new Set<string>();
  for (const t of tiers) {
    const key = t.name.toLowerCase();
    if (seenNames.has(key)) {
      return { ok: false, error: `Duplicate tier name "${t.name}". Each tier name must be unique.` };
    }
    seenNames.add(key);
  }

  // Ensure at most one active tier is marked popular
  let foundPopular = false;
  const normalizedTiers = tiers.map((t) => {
    const isPopular = t.active && t.popular && !foundPopular;
    if (isPopular) foundPopular = true;
    return {
      ...t,
      popular: isPopular,
      inclusions: t.inclusions.map((line) => line.trim()).filter(Boolean),
    };
  });

  const before = await prisma.insuranceTier.findMany({
    orderBy: { pricePerDay: "asc" },
  });

  try {
    await prisma.$transaction(async (tx) => {
      // Clear popular flags first so there are no transient conflicts
      await tx.insuranceTier.updateMany({ data: { popular: false } });

      for (const tier of normalizedTiers) {
        if (tier.id) {
          await tx.insuranceTier.update({
            where: { id: tier.id },
            data: {
              name: tier.name,
              pricePerDay: tier.pricePerDay,
              excess: tier.excess,
              bond: tier.bond,
              inclusions: tier.inclusions,
              popular: tier.popular,
              active: tier.active,
            },
          });
        } else {
          await tx.insuranceTier.create({
            data: {
              name: tier.name,
              pricePerDay: tier.pricePerDay,
              excess: tier.excess,
              bond: tier.bond,
              inclusions: tier.inclusions,
              popular: tier.popular,
              active: tier.active,
            },
          });
        }
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save insurance tiers.";
    return { ok: false, error: msg.includes("Unique") ? "Tier names must be unique." : msg };
  }

  const after = await prisma.insuranceTier.findMany({
    orderBy: { pricePerDay: "asc" },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "settings.insurance_tiers_update",
    entity: "InsuranceTier",
    entityId: "all",
    before,
    after,
  });

  revalidateTag("settings");
  revalidatePath("/");
  revalidatePath("/fleet");
  revalidatePath("/search");
  revalidatePath("/booking");
  revalidatePath("/insurance");
  revalidatePath("/admin/settings");
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/bookings/new");
  revalidatePath("/admin/vehicles");

  return { ok: true };
}

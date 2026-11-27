"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

export async function updateCategoryRateAction(input: {
  categoryId: string;
  dailyRateCents: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) {
    return {
      ok: false,
      error:
        auth.reason === "unauthenticated"
          ? "Not signed in."
          : auth.reason === "mfa_required"
            ? "MFA verification required."
            : "Manager or Super Admin access required.",
    };
  }

  if (
    !Number.isInteger(input.dailyRateCents) ||
    input.dailyRateCents <= 0 ||
    input.dailyRateCents > 1_000_000
  ) {
    return { ok: false, error: "Daily rate must be between $0.01 and $10,000.00." };
  }

  const category = await prisma.vehicleCategory.findUnique({
    where: { id: input.categoryId },
  });
  if (!category) return { ok: false, error: "Category not found." };

  if (category.defaultDailyRate === input.dailyRateCents) {
    return { ok: true };
  }

  await prisma.vehicleCategory.update({
    where: { id: input.categoryId },
    data: { defaultDailyRate: input.dailyRateCents },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "category.rate_update",
    entity: "VehicleCategory",
    entityId: input.categoryId,
    before: { dailyRateCents: category.defaultDailyRate },
    after: { dailyRateCents: input.dailyRateCents },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/");
  revalidatePath("/quote");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

const ALLOWED_TARGET_STATUSES = ["Approved", "Rejected"] as const;

function revalidateReviewSurfaces(
  vehicle?: { slug: string; category?: { slug: string } | null } | null,
) {
  revalidatePath("/admin/reviews");
  revalidatePath("/");
  revalidatePath("/reviews");
  if (vehicle?.category?.slug && vehicle.slug) {
    revalidatePath(`/fleet/${vehicle.category.slug}/${vehicle.slug}`);
  }
}

export async function setReviewStatus(
  reviewId: string,
  newStatus: "Approved" | "Rejected",
  reason?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  if (!ALLOWED_TARGET_STATUSES.includes(newStatus)) {
    return { ok: false, error: "Invalid status." };
  }

  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    include: { vehicle: { select: { slug: true, category: { select: { slug: true } } } } },
  });
  if (!review) return { ok: false, error: "Review not found." };

  await prisma.review.update({
    where: { id: reviewId },
    data: {
      status: newStatus,
      adminResponse: reason ?? review.adminResponse,
    },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: `review.${newStatus.toLowerCase()}`,
    entity: "Review",
    entityId: reviewId,
    before: { status: review.status },
    after: { status: newStatus, reason: reason ?? null },
  });

  revalidateReviewSurfaces(review.vehicle);
  return { ok: true };
}

export async function setReviewResponse(
  reviewId: string,
  response: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    include: { vehicle: { select: { slug: true, category: { select: { slug: true } } } } },
  });
  if (!review) return { ok: false, error: "Review not found." };

  const trimmed = response.trim().slice(0, 2000);

  await prisma.review.update({
    where: { id: reviewId },
    data: { adminResponse: trimmed || null },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "review.respond",
    entity: "Review",
    entityId: reviewId,
    before: { adminResponse: review.adminResponse },
    after: { adminResponse: trimmed || null },
  });

  revalidateReviewSurfaces(review.vehicle);
  return { ok: true };
}

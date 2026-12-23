"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const reviewSchema = z.object({
  token: z.string().min(10),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(10, "Please write at least 10 characters").max(1000),
});

export async function submitPublicReview(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { reviewToken: d.token },
    select: { id: true, status: true, customerId: true, vehicleId: true },
  });
  if (!booking) return { ok: false, error: "Review link not found." };
  if (booking.status !== "Returned" && booking.status !== "Closed") {
    return { ok: false, error: "This rental isn't complete yet." };
  }
  if (!booking.customerId) {
    return { ok: false, error: "We don't have a customer record for this booking. Contact us." };
  }

  const existing = await prisma.review.findFirst({ where: { bookingId: booking.id } });
  if (existing) return { ok: false, error: "You've already submitted a review for this rental." };

  try {
    await prisma.review.create({
      data: {
        customerId: booking.customerId,
        bookingId: booking.id,
        vehicleId: booking.vehicleId,
        rating: d.rating,
        title: d.title || null,
        body: d.body,
        status: "Pending",
      },
    });
  } catch (err) {
    console.error("[review] submitPublicReview failed:", err);
    return { ok: false, error: "Could not save your review right now. Please try again." };
  }

  revalidatePath(`/review/${d.token}`);
  revalidatePath("/admin/reviews");
  return { ok: true };
}

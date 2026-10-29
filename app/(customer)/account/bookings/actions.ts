"use server";

import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";

export async function submitReview(input: {
  bookingId: string;
  rating: number;
  title: string;
  body: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireCustomer();
  if (!auth.ok || !auth.customer) return { ok: false, error: "Not signed in." };

  if (input.rating < 1 || input.rating > 5) return { ok: false, error: "Rating must be 1-5." };
  if (input.body.trim().length < 10) return { ok: false, error: "Please write at least 10 characters." };
  if (input.body.length > 1000) return { ok: false, error: "Review too long." };
  if (input.title.length > 120) return { ok: false, error: "Title too long." };

  const booking = await prisma.booking.findFirst({
    where: { id: input.bookingId, customerId: auth.customer.id },
  });
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "Returned" && booking.status !== "Closed" && booking.returnDate > new Date()) {
    return { ok: false, error: "You can only review completed rentals." };
  }

  const existing = await prisma.review.findFirst({
    where: { customerId: auth.customer.id, bookingId: booking.id },
  });
  if (existing) return { ok: false, error: "You've already reviewed this booking." };

  await prisma.review.create({
    data: {
      customerId: auth.customer.id,
      bookingId: booking.id,
      vehicleId: booking.vehicleId,
      rating: input.rating,
      title: input.title.trim() || null,
      body: input.body.trim(),
      status: "Pending",
    },
  });

  revalidatePath(`/account/bookings/${booking.id}`);
  return { ok: true };
}

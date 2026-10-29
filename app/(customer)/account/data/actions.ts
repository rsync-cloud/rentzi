"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";

export async function exportMyDataAction(): Promise<
  { ok: true; json: string; filename: string } | { ok: false; error: string }
> {
  const auth = await requireCustomer();
  if (!auth.ok) return { ok: false, error: "Not signed in." };

  const [profile, customer, bookings, reviews] = await Promise.all([
    prisma.profile.findUnique({
      where: { id: auth.user.id },
      select: { email: true, role: true, createdAt: true },
    }),
    auth.customer
      ? prisma.customer.findUnique({ where: { id: auth.customer.id } })
      : null,
    auth.customer
      ? prisma.booking.findMany({
          where: { customerId: auth.customer.id },
          select: {
            reference: true, status: true, pickupDate: true, returnDate: true,
            pickupTime: true, returnTime: true, totalAmount: true, paidAmount: true,
            gstAmount: true, driverJson: true, customerNotes: true, createdAt: true,
          },
        })
      : [],
    auth.customer
      ? prisma.review.findMany({
          where: { customerId: auth.customer.id },
          select: { rating: true, title: true, body: true, status: true, createdAt: true },
        })
      : [],
  ]);

  const data = {
    exportedAt: new Date().toISOString(),
    profile,
    customer,
    bookings,
    reviews,
  };

  const filename = `ferndrive-data-${new Date().toISOString().slice(0, 10)}.json`;
  return { ok: true, json: JSON.stringify(data, null, 2), filename };
}

export async function deleteAccountAction(): Promise<{ ok: boolean; error?: string }> {
  const auth = await requireCustomer();
  if (!auth.ok) return { ok: false, error: "Not signed in." };

  // Cancel any upcoming bookings
  if (auth.customer) {
    await prisma.booking.updateMany({
      where: {
        customerId: auth.customer.id,
        status: { in: ["Reserved", "Confirmed"] },
        pickupDate: { gt: new Date() },
      },
      data: { status: "Cancelled", cancelledAt: new Date(), cancellationReason: "Account deleted by user" },
    });
  }

  // Soft-delete the profile
  await prisma.profile.update({
    where: { id: auth.user.id },
    data: { deletedAt: new Date() },
  });

  // Sign out everywhere
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });

  redirect("/?deleted=1");
}

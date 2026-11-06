"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/customer";

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/**
 * Attaches any guest bookings made with the same email to the customer's account.
 * Creates a Customer row from the most recent booking's driverJson if none exists.
 */
export async function linkExistingBookings(): Promise<
  { ok: true; linked: number } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user || !user.email) return { ok: false, error: "Not signed in." };

  // Find guest bookings for this email not yet linked
  const guestBookings = await prisma.booking.findMany({
    where: {
      guestEmail: user.email,
      customerId: null,
      status: { notIn: ["Cancelled"] },
    },
    orderBy: { createdAt: "desc" },
  });

  if (guestBookings.length === 0) {
    return { ok: true, linked: 0 };
  }

  // Find or create Customer
  let customer = await prisma.customer.findUnique({
    where: { userId: user.id },
  });

  if (!customer) {
    const mostRecent = guestBookings[0];
    const driver = (mostRecent.driverJson ?? {}) as Record<string, string>;

    const firstName =
      driver.firstName ??
      (typeof user.user_metadata?.first_name === "string"
        ? user.user_metadata.first_name
        : "Customer");
    const lastName =
      driver.lastName ??
      (typeof user.user_metadata?.last_name === "string"
        ? user.user_metadata.last_name
        : "Account");
    const phone = driver.phone ?? mostRecent.guestPhone ?? "-";

    try {
      customer = await prisma.customer.create({
        data: {
          userId: user.id,
          firstName,
          lastName,
          phone,
          dob: driver.dob ? new Date(driver.dob) : null,
          licenceNumber: driver.licenceNumber ?? null,
          licenceCountry: driver.licenceCountry ?? "NZ",
          licenceClass: driver.licenceClass ?? null,
          licenceExpiry: driver.licenceExpiry ? new Date(driver.licenceExpiry) : null,
          address1: driver.address1 ?? null,
          address2: driver.address2 ?? null,
          city: driver.city ?? null,
          postcode: driver.postcode ?? null,
          country: driver.country ?? "NZ",
        },
      });
    } catch (e) {
      // Race with ensureCustomerRecord / another tab / a parallel action.
      // Unique constraint on userId is our friend - re-fetch the winner.
      if (e instanceof Error && e.message.includes("Customer_userId_key")) {
        const refetched = await prisma.customer.findUnique({
          where: { userId: user.id },
        });
        if (!refetched) throw e;
        customer = refetched;
      } else {
        throw e;
      }
    }
  }

  // Link all guest bookings
  await prisma.booking.updateMany({
    where: { id: { in: guestBookings.map((b) => b.id) } },
    data: { customerId: customer.id },
  });

  return { ok: true, linked: guestBookings.length };
}

/**
 * Skips the linking wizard and marks the account as ready.
 */
export async function skipLinking() {
  redirect("/account");
}

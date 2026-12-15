"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/customer";
import { revokeCurrentSession } from "@/lib/auth/session";

export async function signOutAction() {
  await revokeCurrentSession();
  redirect("/");
}

export async function linkExistingBookings(): Promise<
  { ok: true; linked: number } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user || !user.email) return { ok: false, error: "Not signed in." };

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

  let customer = await prisma.customer.findUnique({
    where: { userId: user.id },
  });

  if (!customer) {
    const mostRecent = guestBookings[0];
    const driver = (mostRecent.driverJson ?? {}) as Record<string, string>;

    const firstName = driver.firstName ?? "Customer";
    const lastName = driver.lastName ?? "Account";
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

  await prisma.booking.updateMany({
    where: { id: { in: guestBookings.map((b) => b.id) } },
    data: { customerId: customer.id },
  });

  return { ok: true, linked: guestBookings.length };
}

export async function skipLinking() {
  redirect("/account");
}

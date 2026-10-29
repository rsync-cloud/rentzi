import { prisma } from "@/lib/prisma";

/**
 * Ensures the given auth user has a Customer row, and that all guest bookings
 * made with their email are attached to it.
 *
 * Seeds from the most recent booking's driverJson if available, otherwise
 * creates an empty row (which the /account/profile page prompts them to fill).
 *
 * Called from requireCustomer on every /account page render.
 */
export async function ensureCustomerRecord(
  userId: string,
  email: string,
): Promise<{
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  phone: string;
} | null> {
  let customer = await prisma.customer.findUnique({ where: { userId } });

  if (!customer) {
    const latestBooking = await prisma.booking.findFirst({
      where: { guestEmail: email },
      orderBy: { createdAt: "desc" },
    });

    const driver = (latestBooking?.driverJson ?? {}) as Record<string, string>;

    try {
      customer = await prisma.customer.create({
        data: {
          userId,
          firstName: driver.firstName?.trim() ?? "",
          lastName: driver.lastName?.trim() ?? "",
          phone: driver.phone?.trim() ?? latestBooking?.guestPhone?.trim() ?? "",
          dob: driver.dob ? new Date(driver.dob) : null,
          licenceNumber: driver.licenceNumber || null,
          licenceCountry: driver.licenceCountry || "NZ",
          licenceClass: driver.licenceClass || null,
          licenceExpiry: driver.licenceExpiry ? new Date(driver.licenceExpiry) : null,
          address1: driver.address1 || null,
          address2: driver.address2 || null,
          city: driver.city || null,
          postcode: driver.postcode || null,
          country: driver.country || "NZ",
        },
      });
    } catch (e) {
      // Race condition: another request created this customer between our
      // findUnique and create. The unique constraint on userId is our friend.
      if (e instanceof Error && e.message.includes("Customer_userId_key")) {
        customer = await prisma.customer.findUnique({ where: { userId } });
        if (!customer) throw e;
      } else {
        throw e;
      }
    }
  }

  await prisma.booking.updateMany({
    where: {
      guestEmail: email,
      NOT: { customerId: customer.id },
    },
    data: { customerId: customer.id },
  });

  return {
    id: customer.id,
    userId,
    firstName: customer.firstName,
    lastName: customer.lastName,
    phone: customer.phone,
  };
}

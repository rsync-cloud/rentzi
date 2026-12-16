import { prisma } from "@/lib/prisma";

function parseSafeDate(val: unknown): Date | null {
  if (typeof val !== "string" || !val.trim()) return null;
  const d = new Date(val.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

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

    const driver = (latestBooking?.driverJson ?? {}) as Record<string, unknown>;

    try {
      customer = await prisma.customer.create({
        data: {
          userId,
          firstName: typeof driver.firstName === "string" ? driver.firstName.trim() : "",
          lastName: typeof driver.lastName === "string" ? driver.lastName.trim() : "",
          phone:
            typeof driver.phone === "string" && driver.phone.trim()
              ? driver.phone.trim()
              : latestBooking?.guestPhone?.trim() ?? "",
          dob: parseSafeDate(driver.dob),
          licenceNumber:
            typeof driver.licenceNumber === "string" && driver.licenceNumber.trim()
              ? driver.licenceNumber.trim()
              : null,
          licenceCountry:
            typeof driver.licenceCountry === "string" && driver.licenceCountry.trim()
              ? driver.licenceCountry.trim()
              : "NZ",
          licenceClass:
            typeof driver.licenceClass === "string" && driver.licenceClass.trim()
              ? driver.licenceClass.trim()
              : null,
          licenceExpiry: parseSafeDate(driver.licenceExpiry),
          address1:
            typeof driver.address1 === "string" && driver.address1.trim()
              ? driver.address1.trim()
              : null,
          address2:
            typeof driver.address2 === "string" && driver.address2.trim()
              ? driver.address2.trim()
              : null,
          city:
            typeof driver.city === "string" && driver.city.trim()
              ? driver.city.trim()
              : null,
          postcode:
            typeof driver.postcode === "string" && driver.postcode.trim()
              ? driver.postcode.trim()
              : null,
          country:
            typeof driver.country === "string" && driver.country.trim()
              ? driver.country.trim()
              : "NZ",
        },
      });
    } catch (e) {
      if (e instanceof Error && e.message.includes("Customer_userId_key")) {
        customer = await prisma.customer.findUnique({ where: { userId } });
        if (!customer) throw e;
      } else {
        throw e;
      }
    }
  }

  await prisma.booking.updateMany({
    where: { guestEmail: email, NOT: { customerId: customer.id } },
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

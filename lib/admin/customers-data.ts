import { prisma } from "@/lib/prisma";

export async function getCustomersList(query?: string) {
  const where = query?.trim()
    ? {
        OR: [
          { firstName: { contains: query, mode: "insensitive" as const } },
          { lastName: { contains: query, mode: "insensitive" as const } },
          { phone: { contains: query, mode: "insensitive" as const } },
          { licenceNumber: { contains: query, mode: "insensitive" as const } },
          { user: { email: { contains: query, mode: "insensitive" as const } } },
        ],
      }
    : {};

  const customers = await prisma.customer.findMany({
    where,
    include: {
      user: { select: { email: true } },
      bookings: {
        select: { id: true, totalAmount: true, status: true, createdAt: true, pickupDate: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return customers.map((c) => {
    const activeBookings = c.bookings.filter((b) => b.status !== "Cancelled");
    const ltv = activeBookings.reduce((s, b) => s + b.totalAmount, 0);
    const lastBooking = activeBookings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    return {
      id: c.id,
      name: `${c.firstName} ${c.lastName}`.trim(),
      email: c.user?.email ?? null,
      phone: c.phone,
      licenceNumber: c.licenceNumber,
      bookingsCount: activeBookings.length,
      lifetimeValue: ltv,
      lastBookingAt: lastBooking?.createdAt ?? null,
      hasUser: !!c.userId,
    };
  });
}

export async function getCustomerDetail(id: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      user: { select: { email: true } },
      bookings: {
        include: { vehicle: true, pickupLocation: true, returnLocation: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });
  if (!customer) return null;

  const ltv = customer.bookings
    .filter((b) => b.status !== "Cancelled")
    .reduce((s, b) => s + b.totalAmount, 0);
  const activeCount = customer.bookings.filter((b) => b.status !== "Cancelled").length;

  return { customer, ltv, activeCount };
}

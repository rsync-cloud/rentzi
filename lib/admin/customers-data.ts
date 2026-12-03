import { prisma } from "@/lib/prisma";

export async function getCustomersList(
  query?: string,
  options?: { page?: number; pageSize?: number },
) {
  const page = Math.max(1, options?.page ?? 1);
  const pageSize = Math.max(1, Math.min(200, options?.pageSize ?? 50));

  const where = query?.trim()
    ? {
        OR: [
          { firstName: { contains: query, mode: "insensitive" as const } },
          { lastName: { contains: query, mode: "insensitive" as const } },
          { phone: { contains: query, mode: "insensitive" as const } },
          { licenceNumber: { contains: query, mode: "insensitive" as const } },
          { country: { contains: query, mode: "insensitive" as const } },
          { user: { email: { contains: query, mode: "insensitive" as const } } },
        ],
      }
    : {};

  const [totalCount, customers] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      include: {
        user: { select: { email: true } },
        bookings: {
          select: { id: true, totalAmount: true, status: true, createdAt: true, pickupDate: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const items = customers.map((c) => {
    const activeBookings = c.bookings.filter((b) => b.status !== "Cancelled");
    const ltv = activeBookings.reduce((s, b) => s + b.totalAmount, 0);
    const lastBooking = activeBookings.sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    )[0];
    return {
      id: c.id,
      firstName: c.firstName,
      lastName: c.lastName,
      name: `${c.firstName} ${c.lastName}`.trim(),
      email: c.user?.email ?? null,
      phone: c.phone,
      dob: c.dob,
      licenceNumber: c.licenceNumber,
      licenceCountry: c.licenceCountry,
      licenceClass: c.licenceClass,
      licenceExpiry: c.licenceExpiry,
      address1: c.address1,
      address2: c.address2,
      city: c.city,
      postcode: c.postcode,
      country: c.country ?? "NZ",
      smsOptIn: c.smsOptIn,
      marketingOptIn: c.marketingOptIn,
      notes: c.notes,
      createdAt: c.createdAt,
      bookingsCount: activeBookings.length,
      lifetimeValue: ltv,
      lastBookingAt: lastBooking?.createdAt ?? null,
      hasUser: !!c.userId,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  };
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

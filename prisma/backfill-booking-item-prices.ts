import { prisma } from "../lib/prisma";

async function main() {
  const items = await prisma.bookingItem.findMany();
  console.log("Booking items count:", items.length);
}

main().finally(() => prisma.$disconnect());

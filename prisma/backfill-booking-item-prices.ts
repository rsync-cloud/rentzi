/**
 * One-time backfill: repair BookingItem.unitPrice and totalPrice for rows
 * created before the updateExtras fix (which was writing unitPrice: 0).
 *
 * Run with:  npx tsx prisma/backfill-booking-item-prices.ts
 *
 * Self-contained: does not import from lib/settings (which uses Next.js
 * unstable_cache and would crash outside the Next.js runtime). Reads the
 * grace period setting directly.
 */

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";

config({ path: ".env.local" });

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

function computeDays(pickup: Date, ret: Date, graceMinutes: number): number {
  const ms = ret.getTime() - pickup.getTime();
  const afterGrace = Math.max(0, ms - graceMinutes * 60_000);
  return Math.max(1, Math.ceil(afterGrace / 86_400_000));
}

async function main() {
  // Read grace period directly from Setting table (no unstable_cache)
  const graceSetting = await prisma.setting.findUnique({
    where: { key: "gracePeriodMinutes" },
  });
  const raw = graceSetting?.valueJson as { minutes?: number } | null;
  const graceMinutes = Math.max(0, Math.min(raw?.minutes ?? 59, 240));

  console.log(`Using graceMinutes=${graceMinutes}`);

  const items = await prisma.bookingItem.findMany({
    include: {
      extra: true,
      booking: true,
    },
  });

  let updated = 0;
  let skipped = 0;
  let unchanged = 0;

  for (const item of items) {
    if (item.extra.name === "After-hours pickup") {
      skipped++;
      continue;
    }

    const days = computeDays(
      item.booking.pickupDate,
      item.booking.returnDate,
      graceMinutes,
    );
    const unitPrice =
      item.extra.flatPrice ?? (item.extra.pricePerDay ?? 0) * days;
    const totalPrice = unitPrice * item.quantity;

    if (item.unitPrice === unitPrice && item.totalPrice === totalPrice) {
      unchanged++;
      continue;
    }

    await prisma.bookingItem.update({
      where: { id: item.id },
      data: { unitPrice, totalPrice },
    });
    updated++;
  }

  console.log(`Backfill complete.`);
  console.log(`  Scanned:   ${items.length}`);
  console.log(`  Updated:   ${updated}`);
  console.log(`  Unchanged: ${unchanged} (prices already correct)`);
  console.log(`  Skipped:   ${skipped} (deprecated After-hours pickup)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";
import { nzDayRange } from "@/lib/admin/nz-range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRead();
  if (!auth.ok) {
    return NextResponse.json({ pickups: 0, returns: 0, total: 0 }, { status: 401 });
  }

  const { start, end } = nzDayRange();
  const [pickups, returns] = await Promise.all([
    prisma.booking.count({
      where: {
        pickupDate: { gte: start, lt: end },
        status: { in: ["Confirmed", "Hired"] },
      },
    }),
    prisma.booking.count({
      where: {
        returnDate: { gte: start, lt: end },
        status: { in: ["Confirmed", "Hired", "Overdue", "Returned"] },
      },
    }),
  ]);

  return NextResponse.json({
    pickups,
    returns,
    total: pickups + returns,
  });
}

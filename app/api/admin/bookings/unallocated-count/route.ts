import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRead();
  if (!auth.ok) {
    return NextResponse.json({ count: 0 }, { status: 401 });
  }

  const count = await prisma.booking.count({
    where: {
      vehicleId: null,
      status: { in: ["Reserved", "Confirmed"] },
    },
  });

  return NextResponse.json({ count });
}

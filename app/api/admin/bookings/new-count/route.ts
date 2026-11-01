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

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const count = await prisma.booking.count({
    where: {
      status: "Confirmed",
      createdAt: { gte: cutoff },
    },
  });

  return NextResponse.json({ count });
}

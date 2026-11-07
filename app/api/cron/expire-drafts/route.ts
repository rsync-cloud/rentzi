import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Find expired Reserved drafts older than 1 hour (grace period for the
  // hold to have already elapsed)
  const cutoff = new Date(Date.now() - 3_600_000);
  const result = await prisma.booking.deleteMany({
    where: {
      status: "Draft",
      expiresAt: { not: null, lte: cutoff },
    },
  });

  return NextResponse.json({ ok: true, deleted: result.count });
}

// QStash sends POST by default. Accept both GET and POST so the
// endpoint works whether triggered by QStash, Vercel cron (GET), or curl.
export const POST = GET;

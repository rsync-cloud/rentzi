import { NextResponse } from "next/server";
import { cleanupRateLimits } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const deleted = await cleanupRateLimits();
  return NextResponse.json({ ok: true, deleted });
}

// QStash sends POST by default. Accept both GET and POST so the
// endpoint works whether triggered by QStash, Vercel cron (GET), or curl.
export const POST = GET;

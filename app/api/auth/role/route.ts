import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth/customer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await getCurrentProfile();
  return NextResponse.json({ role: profile?.role ?? null });
}

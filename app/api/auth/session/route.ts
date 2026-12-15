import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }
  return NextResponse.json({
    authenticated: true,
    user: { id: session.id, email: session.email, role: session.role, mfaLevel: session.mfaLevel },
  });
}

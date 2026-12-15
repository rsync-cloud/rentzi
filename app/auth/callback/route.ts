export const dynamic = "force-dynamic";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const next = url.searchParams.get("next") ?? "/account";
  return NextResponse.redirect(new URL(next, url.origin));
}

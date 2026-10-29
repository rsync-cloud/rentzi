import { NextResponse, type NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { removeVehicleBlock } from "@/app/(admin)/admin/(shell)/maintenance/actions";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await removeVehicleBlock(id);
  const referer = request.headers.get("referer") ?? "/admin/maintenance";
  if (!result.ok) {
    return NextResponse.redirect(new URL(`/admin/maintenance?error=${encodeURIComponent(result.error)}`, referer));
  }
  return NextResponse.redirect(new URL(referer));
}

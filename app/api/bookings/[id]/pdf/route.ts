import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { requireRead } from "@/lib/auth/guard";
import { generateBookingPdfBuffer } from "@/lib/pdf/generate-booking-pdf";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  let authorized = false;

  // 1. Customer session/cookie access
  const access = await requireBookingAccess(id);
  if (access) authorized = true;

  // 2. Token-gated email link access
  if (!authorized && token) {
    const b = await prisma.booking.findFirst({
      where: { id, accessToken: token },
      select: { id: true, accessTokenExpiresAt: true },
    });
    if (b && (!b.accessTokenExpiresAt || b.accessTokenExpiresAt > new Date())) {
      authorized = true;
    }
  }

  // 3. Admin portal session access
  if (!authorized) {
    const adminAuth = await requireRead();
    if (adminAuth.ok) authorized = true;
  }

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized or expired link" }, { status: 403 });
  }

  try {
    const result = await generateBookingPdfBuffer(id);
    if (!result) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const prefix = result.status === "Reserved" ? "ferndrive-reservation" : "ferndrive-booking";
    return new NextResponse(new Uint8Array(result.buffer), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${prefix}-${result.reference}.pdf"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("[booking-pdf] generation failed:", e);
    return NextResponse.json({ error: "Failed to generate booking PDF" }, { status: 500 });
  }
}

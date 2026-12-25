export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { requireRead } from "@/lib/auth/guard";
import { generateBookingPdfBuffer } from "@/lib/pdf/generate-booking-pdf";
import type { BookingPdfDocType } from "@/lib/pdf/booking-document";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const rawDoc = url.searchParams.get("docType");
  const allowedDocs: BookingPdfDocType[] = ["confirmation", "invoice", "receipt", "agreement", "bond"];
  const docType: BookingPdfDocType = allowedDocs.includes(rawDoc as BookingPdfDocType)
    ? (rawDoc as BookingPdfDocType)
    : "confirmation";
  const wantInline = url.searchParams.get("inline") === "1";

  let authorized = false;

  // 1. Customer session/cookie access
  const access = await requireBookingAccess(id);
  if (access) authorized = true;

  // 2. Token-gated email link access
  if (!authorized && token) {
    const b = await prisma.booking.findUnique({
      where: { id },
      select: { id: true, status: true, accessToken: true, accessTokenExpiresAt: true },
    });
    const terminalStates = new Set(["Confirmed", "Hired", "Returned", "Closed", "Cancelled"]);
    const tokenMatches = Boolean(b && b.accessToken && b.accessToken === token);
    const notExpired =
      !b?.accessTokenExpiresAt ||
      terminalStates.has(b.status) ||
      b.accessTokenExpiresAt > new Date();
    if (tokenMatches && notExpired) {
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
    const result = await generateBookingPdfBuffer(id, docType);
    if (!result) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const prefix = docType === "confirmation"
      ? (result.status === "Reserved" ? "rentzi-reservation" : "rentzi-booking")
      : `rentzi-${docType}`;
    return new NextResponse(new Uint8Array(result.buffer), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `${wantInline ? "inline" : "attachment"}; filename="${prefix}-${result.reference}.pdf"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("[booking-pdf] generation failed:", e);
    return NextResponse.json({ error: "Failed to generate booking PDF" }, { status: 500 });
  }
}

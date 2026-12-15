export const dynamic = "force-dynamic";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { setBookingCookie } from "@/lib/booking-access";

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = new URL(req.url);

  const booking = await prisma.booking.findFirst({
    where: { accessToken: token },
  });

  if (!booking) {
    return NextResponse.redirect(new URL("/booking/expired", url.origin));
  }
  if (booking.accessTokenExpiresAt && booking.accessTokenExpiresAt < new Date()) {
    return NextResponse.redirect(new URL("/booking/expired", url.origin));
  }

  await setBookingCookie(booking.id, token);

  // Send them to the furthest step they've reached
  let dest = `/booking/${booking.id}`;
  if (booking.paymentIntentId) dest = `/booking/${booking.id}/payment`;
  else if (booking.customerId) dest = `/booking/${booking.id}/payment`;
  else if (booking.insuranceTierId) dest = `/booking/${booking.id}/details`;
  else dest = `/booking/${booking.id}/insurance`;

  return NextResponse.redirect(new URL(dest, url.origin));
}

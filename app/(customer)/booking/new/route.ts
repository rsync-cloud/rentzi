import { NextResponse, type NextRequest } from "next/server";
import { createDraftBooking } from "../actions";
import { bookingCookieName, bookingCookieOptions } from "@/lib/booking-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const sp = url.searchParams;

  const required = [
    "vehicleId",
    "pickupLocationName",
    "returnLocationName",
    "pickupDate",
    "pickupTime",
    "returnDate",
    "returnTime",
  ] as const;

  const missing = required.filter((k) => !sp.get(k));
  if (missing.length > 0) {
    return NextResponse.redirect(
      new URL(`/search?error=${encodeURIComponent(`Missing: ${missing.join(", ")}`)}`, url.origin),
    );
  }

  const res = await createDraftBooking({
    vehicleId: sp.get("vehicleId")!,
    pickupLocationName: sp.get("pickupLocationName")!,
    returnLocationName: sp.get("returnLocationName")!,
    pickupDate: sp.get("pickupDate")!,
    pickupTime: sp.get("pickupTime")!,
    returnDate: sp.get("returnDate")!,
    returnTime: sp.get("returnTime")!,
  });

  if (!res.ok) {
    const qs = new URLSearchParams({
      pickupLocation: sp.get("pickupLocationName")!,
      pickupDate: sp.get("pickupDate")!,
      pickupTime: sp.get("pickupTime")!,
      returnDate: sp.get("returnDate")!,
      returnTime: sp.get("returnTime")!,
      error: res.error,
    });
    return NextResponse.redirect(new URL(`/search?${qs.toString()}`, url.origin));
  }

  // Set cookie on the redirect response - this is what a Route Handler can do
  // and a Server Component cannot.
  const redirect = NextResponse.redirect(new URL(`/booking/${res.id}`, url.origin));
  redirect.cookies.set(
    bookingCookieName(res.id),
    res.accessToken,
    bookingCookieOptions(),
  );
  return redirect;
}

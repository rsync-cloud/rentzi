import { NextResponse, type NextRequest } from "next/server";
import { createDraftBooking } from "../actions";
import { bookingCookieName, bookingCookieOptions } from "@/lib/booking-access";
import { prisma } from "@/lib/prisma";
import { nzDateTimeToUtc } from "@/lib/nz-time";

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

  const vehicleId = sp.get("vehicleId")!;
  const pickupLocationName = sp.get("pickupLocationName")!;
  const returnLocationName = sp.get("returnLocationName")!;
  const pickupDate = sp.get("pickupDate")!;
  const pickupTime = sp.get("pickupTime")!;
  const returnDate = sp.get("returnDate")!;
  const returnTime = sp.get("returnTime")!;

  // Resume-own-draft: if this browser holds an active draft for the same
  // vehicle + dates, redirect into it instead of creating a duplicate.
  const existingDraftIds = request.cookies
    .getAll()
    .filter((c) => c.name.startsWith("bk_"))
    .map((c) => c.name.slice(3));

  if (existingDraftIds.length > 0) {
    try {
      const pickupAt = nzDateTimeToUtc(pickupDate, pickupTime);
      const returnAt = nzDateTimeToUtc(returnDate, returnTime);
      const existing = await prisma.booking.findFirst({
        where: {
          id: { in: existingDraftIds },
          vehicleId,
          status: "Draft",
          pickupDate: pickupAt,
          returnDate: returnAt,
          OR: [{ expiresAt: { gt: new Date() } }, { expiresAt: null }],
          accessToken: { not: null },
        },
        select: { id: true, accessToken: true },
      });
      if (existing && existing.accessToken) {
        const redirect = NextResponse.redirect(new URL(`/booking/${existing.id}`, url.origin));
        redirect.cookies.set(
          bookingCookieName(existing.id),
          existing.accessToken,
          bookingCookieOptions(),
        );
        return redirect;
      }
    } catch {
      // Fall through to fresh draft on any lookup error
    }
  }

  const res = await createDraftBooking({
    vehicleId,
    pickupLocationName,
    returnLocationName,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
  });

  if (!res.ok) {
    // Availability conflicts are handled silently: the customer is redirected
    // to the search results where the vehicle will appear under "Booked on
    // your dates" with an "Ask about similar" CTA. No error banner needed.
    // Other errors (missing fields, invalid dates) still surface.
    const isAvailabilityConflict =
      res.error.startsWith("This vehicle was just booked") ||
      res.error.startsWith("This vehicle is currently on hold");

    const qs = new URLSearchParams({
      pickupLocation: pickupLocationName,
      pickupDate,
      pickupTime,
      returnDate,
      returnTime,
    });
    if (!isAvailabilityConflict) {
      qs.set("error", res.error);
    }
    return NextResponse.redirect(new URL(`/search?${qs.toString()}`, url.origin));
  }

  const redirect = NextResponse.redirect(new URL(`/booking/${res.id}`, url.origin));
  redirect.cookies.set(
    bookingCookieName(res.id),
    res.accessToken,
    bookingCookieOptions(),
  );
  return redirect;
}

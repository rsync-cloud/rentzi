import { NextResponse, type NextRequest } from "next/server";
import { createDraftBooking } from "../actions";
import { bookingCookieName, bookingCookieOptions } from "@/lib/booking-access";
import { prisma } from "@/lib/prisma";
import { nzDateTimeToUtc } from "@/lib/nz-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function defaultNzDates() {
  const nzNow = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Pacific/Auckland" }),
  );
  const pickup = new Date(nzNow);
  pickup.setDate(pickup.getDate() + 1);
  const ret = new Date(pickup);
  ret.setDate(ret.getDate() + 3);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  return {
    pickupDate: fmt(pickup),
    pickupTime: "09:00",
    returnDate: fmt(ret),
    returnTime: "09:00",
  };
}

export async function GET(request: NextRequest) {
  if (
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch" ||
    new URL(request.url).searchParams.has("_rsc")
  ) {
    return new NextResponse(null, { status: 204 });
  }
  const url = new URL(request.url);
  const sp = url.searchParams;

  const rawCategoryId = sp.get("categoryId")?.trim() || "";
  const rawVehicleId = sp.get("vehicleId")?.trim() || "";
  const fromQuickBook = !rawCategoryId && !rawVehicleId;

  let resolvedCategoryId = rawCategoryId;
  if (fromQuickBook) {
    const firstActiveCategory = await prisma.vehicleCategory.findFirst({
      where: { active: true },
      orderBy: [{ defaultDailyRate: "asc" }, { name: "asc" }],
      select: { id: true },
    });
    if (!firstActiveCategory) {
      return NextResponse.redirect(new URL("/fleet", url.origin));
    }
    resolvedCategoryId = firstActiveCategory.id;
  }
  let vehicleDefaultLocation: string | null = null;
  if (rawVehicleId) {
    const v = await prisma.vehicle.findUnique({
      where: { id: rawVehicleId },
      select: { categoryId: true, location: { select: { name: true } } },
    });
    if (!resolvedCategoryId) resolvedCategoryId = v?.categoryId ?? "";
    vehicleDefaultLocation = v?.location?.name ?? null;
  }

  let pickupLocationName = sp.get("pickupLocationName")?.trim() || "";
  if (!pickupLocationName) {
    if (vehicleDefaultLocation) {
      pickupLocationName = vehicleDefaultLocation;
    } else {
      const firstBranch = await prisma.location.findFirst({
        where: { active: true },
        orderBy: { name: "asc" },
        select: { name: true },
      });
      pickupLocationName = firstBranch?.name ?? "Auckland";
    }
  }
  const returnLocationName =
    sp.get("returnLocationName")?.trim() || pickupLocationName;

  const defaults = defaultNzDates();
  const pickupDate = sp.get("pickupDate")?.trim() || defaults.pickupDate;
  const pickupTime = sp.get("pickupTime")?.trim() || defaults.pickupTime;
  const returnDate = sp.get("returnDate")?.trim() || defaults.returnDate;
  const returnTime = sp.get("returnTime")?.trim() || defaults.returnTime;

  const existingDraftIds = request.cookies
    .getAll()
    .filter((c) => c.name.startsWith("bk_"))
    .map((c) => c.name.slice(3));

  if (existingDraftIds.length > 0 && resolvedCategoryId) {
    try {
      const pickupAt = nzDateTimeToUtc(pickupDate, pickupTime);
      const returnAt = nzDateTimeToUtc(returnDate, returnTime);
      const existing = await prisma.booking.findFirst({
        where: {
          id: { in: existingDraftIds },
          categoryId: resolvedCategoryId,
          status: "Draft",
          pickupDate: pickupAt,
          returnDate: returnAt,
          OR: [{ expiresAt: { gt: new Date() } }, { expiresAt: null }],
          accessToken: { not: null },
        },
        select: { id: true, accessToken: true },
      });
      if (existing && existing.accessToken) {
        const targetPath = fromQuickBook
          ? `/booking/${existing.id}?autoEdit=1`
          : `/booking/${existing.id}`;
        const redirect = NextResponse.redirect(new URL(targetPath, url.origin));
        redirect.cookies.set(
          bookingCookieName(existing.id),
          existing.accessToken,
          bookingCookieOptions(),
        );
        return redirect;
      }
    } catch {
      // Fall through to fresh draft
    }
  }

  const res = await createDraftBooking({
    categoryId: resolvedCategoryId,
    vehicleId: rawVehicleId || undefined,
    pickupLocationName,
    returnLocationName,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
  });

  if (!res.ok) {
    const qs = new URLSearchParams({
      pickupLocation: pickupLocationName,
      returnLocation: returnLocationName,
      pickupDate,
      pickupTime,
      returnDate,
      returnTime,
      error: res.error,
    });
    return NextResponse.redirect(new URL(`/search?${qs.toString()}`, url.origin));
  }

  const targetPath = fromQuickBook
    ? `/booking/${res.id}?autoEdit=1`
    : `/booking/${res.id}`;
  const redirect = NextResponse.redirect(new URL(targetPath, url.origin));
  redirect.cookies.set(
    bookingCookieName(res.id),
    res.accessToken,
    bookingCookieOptions(),
  );
  return redirect;
}

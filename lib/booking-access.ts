import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

const COOKIE_PREFIX = "bk_";

export function bookingCookieName(bookingId: string): string {
  return `${COOKIE_PREFIX}${bookingId}`;
}

export function bookingCookieOptions(maxAgeSec = 86_400) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSec,
  };
}


export function newAccessToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function setBookingCookie(bookingId: string, token: string, maxAgeSec = 86_400) {
  const store = await cookies();
  store.set(`${COOKIE_PREFIX}${bookingId}`, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSec,
  });
}

export async function getBookingCookie(bookingId: string): Promise<string | null> {
  const store = await cookies();
  return store.get(`${COOKIE_PREFIX}${bookingId}`)?.value ?? null;
}

export async function requireBookingAccess(bookingId: string) {
  const token = await getBookingCookie(bookingId);
  if (!token) return null;
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return null;
  if (booking.accessToken !== token) return null;
  if (booking.accessTokenExpiresAt && booking.accessTokenExpiresAt < new Date()) return null;
  return booking;
}

import { getCurrentUser } from "@/lib/auth/customer";

/**
 * Allows access if either:
 *  - the browser has a valid booking cookie (guest flow), OR
 *  - the signed-in user's Customer row matches the booking's customerId
 */
export async function canAccessBooking(bookingId: string) {
  const cookieAccess = await requireBookingAccess(bookingId);
  if (cookieAccess) return cookieAccess;

  const user = await getCurrentUser();
  if (!user) return null;

  const customer = await prisma.customer.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!customer) return null;

  return prisma.booking.findFirst({
    where: { id: bookingId, customerId: customer.id },
  });
}

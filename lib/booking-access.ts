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

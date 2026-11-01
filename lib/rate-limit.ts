// Structural type: works with Next 15's ReadonlyHeaders without importing it
type HeadersLike = { get(name: string): string | null };
import { prisma } from "@/lib/prisma";
import { createHash } from "node:crypto";

/**
 * Extract the caller's IP. Trusts Vercel's x-forwarded-for header (production)
 * and falls back to x-real-ip / ::1 (local dev).
 */
export async function getClientIp(headers: HeadersLike): Promise<string> {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = headers.get("x-real-ip");
  if (real) return real.trim();
  return "::1";
}

/**
 * Hash an identifier before storing it. We don't want raw IPs sitting in the
 * database forever - a hash is enough to count attempts without being
 * personally identifiable if the table leaked.
 *
 * Salt from RATE_LIMIT_SALT env var, falls back to a compile-time constant.
 * Rotate the salt only if you want to reset all counters.
 */
function hashKey(identifier: string): string {
  const salt = process.env.RATE_LIMIT_SALT ?? "ferndrive-rate-limit-salt-v1";
  return createHash("sha256").update(salt + ":" + identifier).digest("hex");
}

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: Date;
};

/**
 * Check + increment a rate limit counter.
 *
 * Reads and writes the RateLimit table atomically:
 *  - If the row exists and hasn't expired, increment count.
 *  - If the row is expired, reset count to 1 and extend expiry.
 *  - If no row, create with count 1.
 *
 * Returns ok=true if count <= max, ok=false if exceeded.
 */
export async function checkRateLimit(
  identifier: string,
  max: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const key = hashKey(identifier);

  try {
    // Upsert with conditional reset logic. Executed atomically at the DB level.
    const rows = await prisma.$queryRaw<Array<{ count: number; expiresAt: Date }>>`
      INSERT INTO "RateLimit" ("key", "count", "expiresAt")
      VALUES (${key}, 1, ${expiresAt})
      ON CONFLICT ("key") DO UPDATE
      SET
        "count" = CASE
          WHEN "RateLimit"."expiresAt" < ${now} THEN 1
          ELSE "RateLimit"."count" + 1
        END,
        "expiresAt" = CASE
          WHEN "RateLimit"."expiresAt" < ${now} THEN ${expiresAt}
          ELSE "RateLimit"."expiresAt"
        END
      RETURNING "count", "expiresAt"
    `;

    const row = rows[0];
    if (!row) {
      // Shouldn't happen - upsert always returns a row. Fail-open if it does.
      return { ok: true, remaining: max, resetAt: expiresAt };
    }

    return {
      ok: row.count <= max,
      remaining: Math.max(0, max - row.count),
      resetAt: row.expiresAt,
    };
  } catch (e) {
    // Fail-open on DB errors - don't block legitimate traffic if the DB is
    // down. Log so you notice in Sentry.
    console.error("[rate-limit] DB check failed, allowing request:", e);
    return { ok: true, remaining: max, resetAt: expiresAt };
  }
}

/**
 * Delete expired counters. Call from a cron. Cheap (index on expiresAt).
 */
export async function cleanupRateLimits(): Promise<number> {
  const result = await prisma.rateLimit.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  return result.count;
}

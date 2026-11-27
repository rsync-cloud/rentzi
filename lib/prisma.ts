import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function isConnectionError(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  const msg = e.message.toLowerCase();
  return (
    msg.includes("can't reach database") ||
    msg.includes("connection terminated") ||
    msg.includes("connection closed") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("timeout exceeded when trying to connect") ||
    msg.includes("timed out fetching a new connection")
  );
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      if (!isConnectionError(e) || i === attempts - 1) throw e;
      // Re-resolves DNS on the next attempt - bypasses a bad round-robin IP
      await new Promise((r) => setTimeout(r, 500 * Math.pow(2, i)));
    }
  }
  throw lastErr;
}

function createPrismaClient(): PrismaClient {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5_000,    // fail fast, retry fast (retry handles transient pool exhaustion)
    idleTimeoutMillis: 10_000,         // release idle connections faster
    max: 5,                            // back to 5; 10 made contention worse
    allowExitOnIdle: true,             // release the pool when process is idle
  });

  const adapter = new PrismaPg(pool);

  // Wrap the client in a proxy that retries connection failures.
  // Prisma 7 client methods are enumerable - we intercept $query/$execute and
  // the model delegates by wrapping `$extends`. The simplest safe approach is
  // an extended client with a query middleware.
  const client = new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

  return client.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          return withRetry(() => query(args));
        },
      },
    },
  }) as unknown as PrismaClient;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

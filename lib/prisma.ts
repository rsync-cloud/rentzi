import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type RequestDbSession = {
  client: PrismaClient;
  pool: Pool;
};

type CloudflareRequestCtx = {
  waitUntil?: (promise: Promise<unknown>) => void;
};

const globalForPrisma = globalThis as unknown as {
  __rentziDevPrisma?: PrismaClient;
  __rentziRequestDbSessions?: WeakMap<object, RequestDbSession>;
};

const requestSessions =
  globalForPrisma.__rentziRequestDbSessions ??
  (globalForPrisma.__rentziRequestDbSessions = new WeakMap<object, RequestDbSession>());

function resolveDatabaseUrl(): string {
  try {
    const cf = getCloudflareContext() as unknown as {
      env?: { HYPERDRIVE?: { connectionString?: string }; DATABASE_URL?: string };
    };
    const url =
      cf?.env?.HYPERDRIVE?.connectionString ||
      cf?.env?.DATABASE_URL ||
      process.env.DATABASE_URL;
    if (url) return url;
  } catch {
    // Outside Cloudflare request context (e.g., Next.js build or CLI)
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return process.env.DATABASE_URL;
}

function createPrismaInstance(
  connectionString: string,
  singleConnection: boolean,
): {
  client: PrismaClient;
  pool: Pool;
} {
  const pool = new Pool({
    connectionString,
    max: singleConnection ? 1 : 10,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: singleConnection ? 1_500 : 20_000,
    keepAlive: !singleConnection,
    allowExitOnIdle: true,
  });

  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  return { client, pool };
}

function getRequestContext(): { ctx?: CloudflareRequestCtx } | null {
  try {
    const cf = getCloudflareContext() as unknown as { ctx?: CloudflareRequestCtx };
    return cf?.ctx ? { ctx: cf.ctx } : null;
  } catch {
    return null;
  }
}

function getPrismaClient(): PrismaClient {
  const isWorkerRuntime =
    typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

  // Local Node.js development: reuse a single client/pool across hot reloads
  if (!isWorkerRuntime && process.env.NODE_ENV === "development") {
    if (!globalForPrisma.__rentziDevPrisma) {
      const url = resolveDatabaseUrl();
      globalForPrisma.__rentziDevPrisma = createPrismaInstance(url, false).client;
    }
    return globalForPrisma.__rentziDevPrisma;
  }

  // Cloudflare Worker request: reuse one single-connection client per request ExecutionContext
  const cfCtx = getRequestContext()?.ctx;
  if (cfCtx) {
    const key = cfCtx as object;
    const existing = requestSessions.get(key);
    if (existing) {
      return existing.client;
    }

    const url = resolveDatabaseUrl();
    const created = createPrismaInstance(url, true);
    requestSessions.set(key, created);
    return created.client;
  }

  // Fallback outside request/dev context (e.g., static build generation)
  const url = resolveDatabaseUrl();
  return createPrismaInstance(url, true).client;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const activeClient = getPrismaClient();
    const value = Reflect.get(activeClient, prop, receiver);
    return typeof value === "function" ? value.bind(activeClient) : value;
  },
}) as PrismaClient;

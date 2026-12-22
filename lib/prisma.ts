import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type CloudflareEnvWithD1 = {
  rentzi_prod?: D1Database;
};

const clientsByBinding = new WeakMap<D1Database, PrismaClient>();

function resolveD1Database(): D1Database {
  try {
    const cf = getCloudflareContext() as unknown as {
      env?: CloudflareEnvWithD1;
    };
    if (cf?.env?.rentzi_prod) {
      return cf.env.rentzi_prod;
    }
  } catch {
    // Outside Cloudflare request context
  }

  throw new Error("D1 binding 'rentzi_prod' is not available in Cloudflare context.");
}

function createD1PrismaClient(db: D1Database): PrismaClient {
  const adapter = new PrismaD1(db);
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function getPrismaClient(): PrismaClient {
  const db = resolveD1Database();
  let client = clientsByBinding.get(db);
  if (!client) {
    client = createD1PrismaClient(db);
    clientsByBinding.set(db, client);
  }
  return client;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const activeClient = getPrismaClient();
    const value = Reflect.get(activeClient, prop, receiver);
    return typeof value === "function" ? value.bind(activeClient) : value;
  },
}) as PrismaClient;

import { config as loadEnv } from "dotenv";

// .env.local takes priority (Next.js convention), .env is a fallback.
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
  },
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
});

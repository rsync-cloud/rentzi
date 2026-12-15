import { prisma } from "../lib/prisma";

async function main() {
  console.log("Seed script ready for D1.");
}

main().finally(() => prisma.$disconnect());

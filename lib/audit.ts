import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function writeAuditLog(args: {
  userId: string | null;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const userAgent = h.get("user-agent") ?? null;

  await prisma.auditLog.create({
    data: {
      userId: args.userId,
      action: args.action,
      entity: args.entity,
      entityId: args.entityId,
      beforeJson: args.before ? JSON.parse(JSON.stringify(args.before)) : undefined,
      afterJson: args.after ? JSON.parse(JSON.stringify(args.after)) : undefined,
      ip,
      userAgent,
    },
  });
}

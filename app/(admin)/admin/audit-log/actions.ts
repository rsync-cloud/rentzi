"use server";

import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function csvEscape(v: unknown): string {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function exportAuditLogCsvAction(filters: {
  entity?: string; action?: string; userId?: string;
}): Promise<{ ok: true; csv: string; filename: string } | { ok: false; error: string }> {
  const auth = await requireRead();
  if (!auth.ok) return { ok: false, error: "Forbidden." };

  // Only apply the userId filter if it's a valid UUID. Anything else is
  // dropped — better than exporting nothing or crashing.
  const userId =
    filters.userId && UUID_RE.test(filters.userId) ? filters.userId : undefined;

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(filters.entity ? { entity: filters.entity } : {}),
      ...(filters.action
        ? { action: { contains: filters.action, mode: "insensitive" as const } }
        : {}),
      ...(userId ? { userId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 10000,
    include: { user: { select: { email: true } } },
  });

  const header = [
    "timestamp",
    "user_email",
    "action",
    "entity",
    "entity_id",
    "ip",
    "user_agent",
  ];
  const rows = logs.map((l) => [
    l.createdAt.toISOString(),
    l.user?.email ?? "system",
    l.action,
    l.entity,
    l.entityId ?? "",
    l.ip ?? "",
    l.userAgent ?? "",
  ]);

  const csv = [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return { ok: true, csv, filename: `ferndrive-audit-${stamp}.csv` };
}

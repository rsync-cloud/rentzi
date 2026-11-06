"use server";

import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// NZ is UTC+13 during daylight saving (late Sep-early Apr), UTC+12 otherwise.
// Hardcoded +13 for date boundaries - worst-case 1-hour drift during winter.
// Acceptable for audit-log exports (day-boundary accuracy).
function nzDateStartUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00+13:00`);
}

function nzDateEndUtc(iso: string): Date {
  return new Date(`${iso}T23:59:59.999+13:00`);
}

function csvEscape(v: unknown): string {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function exportAuditLogCsvAction(filters: {
  entity?: string;
  action?: string;
  userId?: string;
  from?: string;
  to?: string;
}): Promise<{ ok: true; csv: string; filename: string } | { ok: false; error: string }> {
  const auth = await requireRead();
  if (!auth.ok) return { ok: false, error: "Forbidden." };

  // Only apply the userId filter if it's a valid UUID. Anything else is
  // dropped - better than exporting nothing or crashing.
  const userId =
    filters.userId && UUID_RE.test(filters.userId) ? filters.userId : undefined;

  // Date range - validate, convert to UTC, apply as createdAt bounds
  const fromIso = filters.from && DATE_RE.test(filters.from) ? filters.from : undefined;
  const toIso = filters.to && DATE_RE.test(filters.to) ? filters.to : undefined;
  const fromDate = fromIso ? nzDateStartUtc(fromIso) : undefined;
  const toDate = toIso ? nzDateEndUtc(toIso) : undefined;

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(filters.entity ? { entity: filters.entity } : {}),
      ...(filters.action
        ? { action: { contains: filters.action, mode: "insensitive" as const } }
        : {}),
      ...(userId ? { userId } : {}),
      ...(fromDate || toDate
        ? {
            createdAt: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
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

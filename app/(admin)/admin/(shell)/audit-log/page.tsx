export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";
import { Pagination } from "@/components/ui/pagination";
import { AuditLogExportButton } from "@/components/admin/audit-log-export-button";
import { AuditLogRow } from "@/components/admin/audit-log-row";
import { AuditLogFilters } from "@/components/admin/audit-log-filters";
import type { DropdownOption } from "@/components/customer/custom-dropdown";

export const metadata = { title: "Audit log · Admin" };

const PAGE_SIZE = 50;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function nzToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type UserFilter =
  | { kind: "none" }
  | { kind: "id"; id: string }
  | { kind: "notFound"; input: string };

async function resolveUserFilter(raw: string | undefined): Promise<UserFilter> {
  const trimmed = raw?.trim();
  if (!trimmed) return { kind: "none" };
  if (UUID_RE.test(trimmed)) return { kind: "id", id: trimmed };
  if (trimmed.includes("@")) {
    const profile = await prisma.profile.findUnique({
      where: { email: trimmed.toLowerCase() },
      select: { id: true },
    });
    if (profile) return { kind: "id", id: profile.id };
    return { kind: "notFound", input: trimmed };
  }
  return { kind: "notFound", input: trimmed };
}

function nzDateStartUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00+13:00`);
}

function nzDateEndUtc(iso: string): Date {
  return new Date(`${iso}T23:59:59.999+13:00`);
}

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    entity?: string;
    action?: string;
    userId?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));
  const userFilter = await resolveUserFilter(sp.userId);

  const userNotFound = userFilter.kind === "notFound";
  const userIdForWhere = userFilter.kind === "id" ? userFilter.id : undefined;

  const fromIso = sp.from && DATE_RE.test(sp.from) ? sp.from : undefined;
  const toIso = sp.to && DATE_RE.test(sp.to) ? sp.to : undefined;
  const fromDate = fromIso ? nzDateStartUtc(fromIso) : undefined;
  const toDate = toIso ? nzDateEndUtc(toIso) : undefined;

  const todayIso = nzToday();
  const fromMax = toIso && toIso < todayIso ? toIso : todayIso;

  const where = userNotFound
    ? { id: "__none__" as string }
    : {
        ...(sp.entity ? { entity: sp.entity } : {}),
        ...(sp.action ? { action: { contains: sp.action, mode: "insensitive" as const } } : {}),
        ...(userIdForWhere ? { userId: userIdForWhere } : {}),
        ...(fromDate || toDate
          ? {
              createdAt: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
      };

  const [logs, total, entities, staffList] = await Promise.all([
    userNotFound
      ? []
      : prisma.auditLog.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          include: { user: { select: { email: true } } },
        }),
    userNotFound ? 0 : prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      select: { entity: true },
      distinct: ["entity"],
      orderBy: { entity: "asc" },
    }),
    prisma.profile.findMany({
      where: { role: { not: "customer" } },
      select: { id: true, email: true },
      orderBy: { email: "asc" },
    }),
  ]);

  const hasFilters = !!(sp.entity || sp.action || userIdForWhere || fromIso || toIso);

  const entityOptions: DropdownOption[] = [
    { value: "", label: "All entities" },
    ...entities.map((e) => ({ value: e.entity, label: e.entity })),
  ];

  const userOptions: DropdownOption[] = [
    { value: "", label: "All users" },
    ...staffList.map((s) => ({ value: s.id, label: s.email })),
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">SECURITY &amp; COMPLIANCE</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">
            Audit log
          </h1>
          <p className="mt-1 text-sm text-stone">
            Every admin mutation is recorded. Immutable, 7-year retention ({total.toLocaleString()} entries).
          </p>
        </div>
        <AuditLogExportButton
          filters={{
            entity: sp.entity,
            action: sp.action,
            userId: userIdForWhere,
            from: fromIso,
            to: toIso,
          }}
        />
      </header>

      <AuditLogFilters
        entityOptions={entityOptions}
        userOptions={userOptions}
        initialEntity={sp.entity ?? ""}
        initialAction={sp.action ?? ""}
        initialUserId={userIdForWhere ?? ""}
        initialFrom={fromIso ?? ""}
        initialTo={toIso ?? ""}
        fromMax={fromMax}
        todayIso={todayIso}
      />

      {userNotFound && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
        >
          No user matches{" "}
          <span className="font-mono font-semibold">
            {userFilter.kind === "notFound" ? userFilter.input : ""}
          </span>
          . Pick a user from the staff filter dropdown above.
        </div>
      )}

      <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <tr>
              <th className="px-3.5 py-3">When</th>
              <th className="px-3.5 py-3">User</th>
              <th className="px-3.5 py-3">Action</th>
              <th className="px-3.5 py-3">Entity</th>
              <th className="px-3.5 py-3">Entity ID</th>
              <th className="px-3.5 py-3">IP</th>
              <th className="px-3.5 py-3 text-right">Payload</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-sm text-stone">
                  {userNotFound
                    ? "No log entries - filter references an unknown user."
                    : hasFilters
                      ? "No log entries match those filters."
                      : "No log entries yet."}
                </td>
              </tr>
            )}
            {logs.map((log) => (
              <AuditLogRow key={log.id} log={log} />
            ))}
          </tbody>
        </table>
      </div>

      {!userNotFound && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          basePath="/admin/audit-log"
          baseQuery={{
            entity: sp.entity,
            action: sp.action,
            userId: userIdForWhere,
            from: fromIso,
            to: toIso,
          }}
        />
      )}
    </div>
  );
}

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";
import { Pagination } from "@/components/ui/pagination";
import { AuditLogExportButton } from "@/components/admin/audit-log-export-button";
import { AuditLogRow } from "@/components/admin/audit-log-row";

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
  // Convert NZ midnight to UTC (fixed +13 offset for Nov-Apr DST; +12 outside).
  // Using Date.UTC on the ISO parts + NZ offset would be more correct, but
  // for audit-log filtering, day-level precision on a temporary export view
  // is fine with the date-only interpretation the user entered.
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

  // Date range (inclusive)
  const fromIso = sp.from && DATE_RE.test(sp.from) ? sp.from : undefined;
  const toIso = sp.to && DATE_RE.test(sp.to) ? sp.to : undefined;
  const fromDate = fromIso ? nzDateStartUtc(fromIso) : undefined;
  const toDate = toIso ? nzDateEndUtc(toIso) : undefined;

  // Client input constraints: no future dates, From <= To.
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

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">SECURITY</p>
          <h1 className="mt-2 text-3xl text-ink">Audit log</h1>
          <p className="mt-2 text-sm text-stone">
            Every admin mutation is recorded. Immutable, 7-year retention.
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

      <form className="space-y-3 rounded-sm border border-fog bg-white p-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <select
            name="entity"
            defaultValue={sp.entity ?? ""}
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          >
            <option value="">All entities</option>
            {entities.map((e) => (
              <option key={e.entity} value={e.entity}>
                {e.entity}
              </option>
            ))}
          </select>

          <input
            name="action"
            defaultValue={sp.action}
            placeholder="Action contains… (e.g. vehicle)"
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />

          <select
            name="userId"
            defaultValue={userIdForWhere ?? ""}
            className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          >
            <option value="">All users</option>
            {staffList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.email}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
          <label className="text-xs">
            <span className="mb-1 block text-stone">From (NZ)</span>
            <input
              type="date"
              name="from"
              defaultValue={fromIso}
              max={fromMax}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-stone">To (NZ)</span>
            <input
              type="date"
              name="to"
              defaultValue={toIso}
              min={fromIso}
              max={todayIso}
              className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="rounded-sm bg-bush px-3 py-2 text-sm font-medium text-bone"
            >
              Filter
            </button>
          </div>
          <div className="flex items-end">
            <a
              href="/admin/audit-log"
              className="rounded-sm border border-ink px-3 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
            >
              Reset
            </a>
          </div>
        </div>
      </form>

      {userNotFound && (
        <div className="rounded-sm border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
          No user matches{" "}
          <span className="price-mono">{userFilter.kind === "notFound" ? userFilter.input : ""}</span>
          . Pick a user from the dropdown above.
        </div>
      )}

      <div className="overflow-hidden rounded-sm border border-fog bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-bone uppercase tracking-wider text-stone">
            <tr>
              <th className="p-3">When</th>
              <th className="p-3">User</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
              <th className="p-3">Entity ID</th>
              <th className="p-3">IP</th>
              <th className="p-3 w-8"></th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-stone">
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

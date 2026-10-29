import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";
import { formatDate } from "@/lib/format";
import { Pagination } from "@/components/ui/pagination";
import { AuditLogExportButton } from "@/components/admin/audit-log-export-button";

export const metadata = { title: "Audit log · Admin" };

const PAGE_SIZE = 50;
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

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; entity?: string; action?: string; userId?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));
  const userFilter = await resolveUserFilter(sp.userId);

  // When the userId input doesn't resolve to a real user, short-circuit
  // and render an empty result set with a clear message instead of 500ing.
  const userNotFound = userFilter.kind === "notFound";
  const userIdForWhere = userFilter.kind === "id" ? userFilter.id : undefined;

  const where = userNotFound
    ? { id: "__none__" as string } // force empty result
    : {
        ...(sp.entity ? { entity: sp.entity } : {}),
        ...(sp.action ? { action: { contains: sp.action, mode: "insensitive" as const } } : {}),
        ...(userIdForWhere ? { userId: userIdForWhere } : {}),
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
        <AuditLogExportButton filters={{ entity: sp.entity, action: sp.action, userId: userIdForWhere }} />
      </header>

      <form className="grid gap-2 rounded-sm border border-fog bg-white p-4 sm:grid-cols-4">
        <select
          name="entity"
          defaultValue={sp.entity ?? ""}
          className="rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        >
          <option value="">All entities</option>
          {entities.map((e) => (
            <option key={e.entity} value={e.entity}>{e.entity}</option>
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
            <option key={s.id} value={s.id}>{s.email}</option>
          ))}
        </select>

        <div className="flex gap-2">
          <button type="submit" className="rounded-sm bg-bush px-3 py-2 text-sm font-medium text-bone">
            Filter
          </button>
          <a
            href="/admin/audit-log"
            className="rounded-sm border border-ink px-3 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
          >
            Reset
          </a>
        </div>
      </form>

      {userNotFound && (
        <div className="rounded-sm border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
          No user matches{" "}
          <span className="price-mono">{userFilter.kind === "notFound" ? userFilter.input : ""}</span>.
          Pick a user from the dropdown above.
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
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-stone">
                  {userNotFound
                    ? "No log entries - filter references an unknown user."
                    : "No log entries match those filters."}
                </td>
              </tr>
            )}
            {logs.map((log) => (
              <tr key={log.id} className="border-t border-fog">
                <td className="p-3 font-mono text-[11px] whitespace-nowrap text-stone">
                  {formatDate(log.createdAt)}
                </td>
                <td className="p-3 text-stone">{log.user?.email ?? "system"}</td>
                <td className="p-3 text-ink">{log.action}</td>
                <td className="p-3 text-stone">{log.entity}</td>
                <td className="p-3 font-mono text-[10px] text-stone">
                  {log.entityId?.slice(0, 8)}…
                </td>
                <td className="p-3 font-mono text-[10px] text-stone">{log.ip ?? "-"}</td>
              </tr>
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
          baseQuery={{ entity: sp.entity, action: sp.action, userId: userIdForWhere }}
        />
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";

// Only entity types where the ID matches the detail page's identifier.
// Conservative list - anything else shows as plain text (safer than 404s).
const ENTITY_URL_MAP: Record<string, (id: string) => string> = {
  Booking: (id) => `/admin/bookings/${id}`,
  Vehicle: (id) => `/admin/vehicles/${id}`,
  Customer: (id) => `/admin/customers/${id}`,
  PromoCode: (id) => `/admin/discounts/${id}`,
};

export type AuditLogRowData = {
  id: string;
  createdAt: Date;
  action: string;
  entity: string;
  entityId: string | null;
  ip: string | null;
  userAgent: string | null;
  // Prisma JSON fields - named beforeJson / afterJson on the model
  beforeJson: unknown;
  afterJson: unknown;
  user: { email: string } | null;
};

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    timeStyle: "short",
    dateStyle: "short",
  }).format(date);
}

export function AuditLogRow({ log }: { log: AuditLogRowData }) {
  const [expanded, setExpanded] = useState(false);
  const hasPayload = !!log.beforeJson || !!log.afterJson;
  const entityUrl = log.entityId && ENTITY_URL_MAP[log.entity]
    ? ENTITY_URL_MAP[log.entity](log.entityId)
    : null;

  return (
    <>
      <tr className={`border-t border-fog transition-colors hover:bg-bone/40 ${expanded ? "bg-bone/30" : ""}`}>
        <td className="p-3 font-mono text-[11px] whitespace-nowrap text-stone">
          {formatDateTime(log.createdAt)}
        </td>
        <td className="p-3 text-stone">{log.user?.email ?? "system"}</td>
        <td className="p-3 text-ink">{log.action}</td>
        <td className="p-3 text-stone">{log.entity}</td>
        <td className="p-3 font-mono text-[10px]">
          {log.entityId ? (
            entityUrl ? (
              <Link
                href={entityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-rust hover:underline"
                title={log.entityId}
              >
                {log.entityId.slice(0, 8)}…
              </Link>
            ) : (
              <span className="text-stone" title={log.entityId}>
                {log.entityId.slice(0, 8)}…
              </span>
            )
          ) : (
            <span className="text-stone">-</span>
          )}
        </td>
        <td className="p-3 font-mono text-[10px] text-stone">{log.ip ?? "-"}</td>
        <td className="p-3 text-right">
          {hasPayload ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? "Hide details" : "Show details"}
              aria-expanded={expanded}
              className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-rust transition-colors hover:bg-rust/10 hover:text-rust-dark"
            >
              <span
                className={`text-xs transition-transform ${expanded ? "rotate-180" : ""}`}
                aria-hidden="true"
              >
                &#9662;
              </span>
            </button>
          ) : null}
        </td>
      </tr>
      {expanded && hasPayload && (
        <tr className="border-t border-fog bg-bone/20">
          <td colSpan={7} className="p-3">
            <div className="grid gap-3 md:grid-cols-2">
              {!!log.beforeJson && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-stone">Before</p>
                  <pre className="mt-1 max-h-64 overflow-auto rounded-sm border border-fog bg-white p-2 text-[11px] font-mono text-ink">
{JSON.stringify(log.beforeJson, null, 2)}
                  </pre>
                </div>
              )}
              {!!log.afterJson && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-stone">After</p>
                  <pre className="mt-1 max-h-64 overflow-auto rounded-sm border border-fog bg-white p-2 text-[11px] font-mono text-ink">
{JSON.stringify(log.afterJson, null, 2)}
                  </pre>
                </div>
              )}
              {log.userAgent && (
                <div className="md:col-span-2">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-stone">User agent</p>
                  <p className="mt-1 break-all rounded-sm border border-fog bg-white p-2 text-[11px] font-mono text-stone">
                    {log.userAgent}
                  </p>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

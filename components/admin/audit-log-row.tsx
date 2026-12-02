"use client";

import { useState } from "react";
import Link from "next/link";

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
  const hasPayload = !!log.beforeJson || !!log.afterJson || !!log.userAgent;
  const entityUrl =
    log.entityId && ENTITY_URL_MAP[log.entity]
      ? ENTITY_URL_MAP[log.entity](log.entityId)
      : null;

  return (
    <>
      <tr
        className={`border-t border-fog/80 transition-colors hover:bg-bone/50 ${
          expanded ? "bg-bone/40" : ""
        }`}
      >
        <td className="px-3.5 py-3 font-mono text-[11px] whitespace-nowrap text-stone">
          {formatDateTime(log.createdAt)}
        </td>
        <td className="px-3.5 py-3 text-xs font-medium text-stone">
          {log.user?.email ?? "system"}
        </td>
        <td className="px-3.5 py-3">
          <span className="inline-flex rounded-full border border-fog bg-bone/80 px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink">
            {log.action}
          </span>
        </td>
        <td className="px-3.5 py-3 text-xs font-semibold text-ink">{log.entity}</td>
        <td className="px-3.5 py-3 font-mono text-[11px]">
          {log.entityId ? (
            entityUrl ? (
              <Link
                href={entityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-rust hover:underline"
                title={log.entityId}
              >
                {log.entityId.slice(0, 8)}...
              </Link>
            ) : (
              <span className="text-stone" title={log.entityId}>
                {log.entityId.slice(0, 8)}...
              </span>
            )
          ) : (
            <span className="text-stone">-</span>
          )}
        </td>
        <td className="px-3.5 py-3 font-mono text-[11px] text-stone">{log.ip ?? "-"}</td>
        <td className="px-3.5 py-3 text-right">
          {hasPayload ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? "Hide payload details" : "Show payload details"}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 rounded-full border border-fog bg-white px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
            >
              <span>{expanded ? "Hide" : "Diff"}</span>
              <span
                className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                aria-hidden="true"
              >
                &#9662;
              </span>
            </button>
          ) : null}
        </td>
      </tr>
      {expanded && hasPayload && (
        <tr className="border-t border-fog/80 bg-bone/30">
          <td colSpan={7} className="p-4">
            <div className="grid gap-3 md:grid-cols-2">
              {!!log.beforeJson && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                    Before
                  </p>
                  <pre className="mt-1.5 max-h-64 overflow-auto rounded-xl border border-fog bg-white p-3 font-mono text-[11px] text-ink">
                    {JSON.stringify(log.beforeJson, null, 2)}
                  </pre>
                </div>
              )}
              {!!log.afterJson && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                    After
                  </p>
                  <pre className="mt-1.5 max-h-64 overflow-auto rounded-xl border border-fog bg-white p-3 font-mono text-[11px] text-ink">
                    {JSON.stringify(log.afterJson, null, 2)}
                  </pre>
                </div>
              )}
              {log.userAgent && (
                <div className="md:col-span-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-stone">
                    User agent
                  </p>
                  <p className="mt-1.5 break-all rounded-xl border border-fog bg-white p-2.5 font-mono text-[11px] text-stone">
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

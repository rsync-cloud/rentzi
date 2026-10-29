import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getComplianceRows } from "@/lib/admin/maintenance-data";
import { fmtNZ } from "@/lib/nz-time";

export const metadata = { title: "Maintenance" };

const SEVERITY_STYLES: Record<string, string> = {
  overdue: "bg-error/10 text-error font-medium",
  urgent: "bg-error/5 text-error",
  warning: "bg-warning/10 text-warning",
  ok: "text-ink",
};

function DateCell({ date, severity }: { date: Date | null; severity: string }) {
  if (!date) return <span className="text-xs text-stone">-</span>;
  const days = Math.floor((date.getTime() - Date.now()) / 86_400_000);
  const suffix = days < 0 ? ` (${Math.abs(days)}d overdue)` : days <= 30 ? ` (${days}d)` : "";
  return (
    <span className={`text-xs ${SEVERITY_STYLES[severity] ?? ""}`}>
      {fmtNZ(date)}{suffix}
    </span>
  );
}

export default async function MaintenancePage() {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const rows = await getComplianceRows();
  const now = new Date();
  const badge = (date: Date | null) => {
    if (!date) return "ok";
    const days = Math.floor((date.getTime() - now.getTime()) / 86_400_000);
    if (days < 0) return "overdue";
    if (days <= 7) return "urgent";
    if (days <= 30) return "warning";
    return "ok";
  };

  const counts = {
    overdue: rows.filter((r) => r.worstSeverity === "overdue").length,
    urgent: rows.filter((r) => r.worstSeverity === "urgent").length,
    warning: rows.filter((r) => r.worstSeverity === "warning").length,
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">FLEET</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Maintenance & compliance</h1>
        <p className="mt-1 text-sm text-stone">
          {rows.length} vehicles
          {counts.overdue > 0 && <span className="ml-2 rounded-sm bg-error/10 px-2 py-0.5 text-xs text-error">{counts.overdue} overdue</span>}
          {counts.urgent > 0 && <span className="ml-2 rounded-sm bg-error/5 px-2 py-0.5 text-xs text-error">{counts.urgent} due soon</span>}
          {counts.warning > 0 && <span className="ml-2 rounded-sm bg-warning/10 px-2 py-0.5 text-xs text-warning">{counts.warning} within 30 days</span>}
        </p>
      </header>

      {rows.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          No active vehicles.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
              <tr>
                <th className="p-3">Rego</th>
                <th className="p-3">Vehicle</th>
                <th className="p-3">Location</th>
                <th className="p-3">Odometer</th>
                <th className="p-3">WOF</th>
                <th className="p-3">Rego expiry</th>
                <th className="p-3">Service due</th>
                <th className="p-3">Inspection</th>
                <th className="p-3">Blocks</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`border-t border-fog ${r.worstSeverity === "overdue" ? "bg-error/5" : r.worstSeverity === "urgent" ? "bg-warning/5" : ""}`}>
                  <td className="p-3 price-mono text-xs">
                    <span className={`inline-block rounded-sm px-1.5 py-0.5 ${
                      r.worstSeverity === "overdue" ? "bg-error/10 text-error"
                      : r.worstSeverity === "urgent" ? "bg-error/5 text-error"
                      : r.worstSeverity === "warning" ? "bg-warning/10 text-warning"
                      : "bg-transparent text-ink"
                    }`}>
                      {r.rego}
                    </span>
                  </td>
                  <td className="p-3 text-ink">{r.make} {r.model} <span className="text-xs text-stone">{r.year}</span></td>
                  <td className="p-3 text-xs text-stone">{r.location}</td>
                  <td className="p-3 price-mono text-xs text-stone">{r.odometer.toLocaleString()} km</td>
                  <td className="p-3"><DateCell date={r.wofExpiry} severity={badge(r.wofExpiry)} /></td>
                  <td className="p-3"><DateCell date={r.regoExpiry} severity={badge(r.regoExpiry)} /></td>
                  <td className="p-3"><DateCell date={r.serviceDueDate} severity={badge(r.serviceDueDate)} /></td>
                  <td className="p-3"><DateCell date={r.inspectionExpiry} severity={badge(r.inspectionExpiry)} /></td>
                  <td className="p-3">
                    {r.activeBlockCount > 0 ? (
                      <span className="rounded-sm bg-warning/10 px-2 py-0.5 text-[10px] font-medium text-warning">
                        {r.activeBlockCount} block{r.activeBlockCount === 1 ? "" : "s"}
                      </span>
                    ) : (
                      <span className="text-xs text-stone">-</span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <Link href={`/admin/maintenance/${r.id}`} className="text-xs font-medium text-rust hover:underline">Manage</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-stone">
        WOF, rego, and service dates are set on each vehicle. Blocks created here exclude the vehicle from bookings and appear as dark blocks on the calendar.
      </p>
    </div>
  );
}

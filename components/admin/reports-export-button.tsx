"use client";

import { useTransition } from "react";
import { exportReportsCsvAction } from "@/app/(admin)/admin/(shell)/reports/actions";
import type { ReportGroupBy } from "@/lib/admin/reports-data";

export function ReportsExportButton({
  fromIso,
  toIso,
  groupBy,
}: {
  fromIso: string;
  toIso: string;
  groupBy: ReportGroupBy;
}) {
  const [pending, startTransition] = useTransition();

  function download() {
    startTransition(async () => {
      const res = await exportReportsCsvAction({ fromIso, toIso, groupBy });
      if (!res.ok) {
        alert(res.error);
        return;
      }
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={pending}
      className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust disabled:opacity-60"
    >
      {pending ? "Exporting..." : "Export CSV"}
    </button>
  );
}

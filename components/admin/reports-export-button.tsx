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
      onClick={download}
      disabled={pending}
      className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
    >
      {pending ? "Exporting..." : "Export CSV"}
    </button>
  );
}

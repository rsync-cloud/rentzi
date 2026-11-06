"use client";

import { useTransition } from "react";
import { exportAuditLogCsvAction } from "@/app/(admin)/admin/(shell)/audit-log/actions";

export function AuditLogExportButton({
  filters,
}: {
  filters: {
    entity?: string;
    action?: string;
    userId?: string;
    from?: string;
    to?: string;
  };
}) {
  const [pending, startTransition] = useTransition();

  function download() {
    startTransition(async () => {
      const res = await exportAuditLogCsvAction(filters);
      if (!res.ok) { alert("Export failed."); return; }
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
      className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
    >
      {pending ? "Exporting…" : "Export CSV"}
    </button>
  );
}

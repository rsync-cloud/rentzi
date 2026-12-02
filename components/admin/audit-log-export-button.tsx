"use client";

import { useState, useTransition } from "react";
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
  const [errMsg, setErrMsg] = useState<string | null>(null);

  function download() {
    setErrMsg(null);
    startTransition(async () => {
      try {
        const res = await exportAuditLogCsvAction(filters);
        if (!res.ok) {
          setErrMsg("Export failed. Please try again.");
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
      } catch {
        setErrMsg("Unable to export audit log CSV right now.");
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={download}
        disabled={pending}
        className="rounded-full border border-fog bg-white px-4 py-2 text-xs font-semibold text-ink shadow-xs transition-colors hover:border-bush hover:bg-bone disabled:opacity-60"
      >
        {pending ? "Exporting..." : "Export CSV"}
      </button>
      {errMsg && <p className="text-[11px] font-medium text-rose-800">{errMsg}</p>}
    </div>
  );
}

"use client";

import { useTransition } from "react";
import { exportMyDataAction } from "@/app/(customer)/account/data/actions";

export function DataExportButton() {
  const [pending, startTransition] = useTransition();

  function download() {
    startTransition(async () => {
      const res = await exportMyDataAction();
      if (!res.ok) { alert(res.error); return; }
      const blob = new Blob([res.json], { type: "application/json" });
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
    <button onClick={download} disabled={pending}
      className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
      {pending ? "Preparing…" : "Download my data (JSON)"}
    </button>
  );
}

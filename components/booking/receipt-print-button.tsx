"use client";

export function ReceiptPrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-xl border border-fog bg-white px-4 text-xs font-semibold text-ink transition-colors hover:border-stone print:hidden"
    >
      Print / Save as PDF
    </button>
  );
}

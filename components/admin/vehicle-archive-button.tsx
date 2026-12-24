"use client";

import { useEffect, useState, useTransition , useRef} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  archiveVehicle,
  unarchiveVehicle,
} from "@/app/(admin)/admin/(shell)/vehicles/actions";

export function VehicleArchiveButton({
  vehicleId,
  archived,
  rego,
  compact = false,
}: {
  vehicleId: string;
  archived: boolean;
  rego: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [tooltipCoords, setTooltipCoords] = useState<{ top: number; left: number; placement: "above" | "below" } | null>(null);

  function showTooltip() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tipWidth = 320;
    const margin = 12;
    const left = Math.min(
      Math.max(margin, rect.right - tipWidth),
      window.innerWidth - tipWidth - margin,
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: "above" | "below" = spaceBelow < 160 ? "above" : "below";
    const top = placement === "above" ? Math.max(12, rect.top - 8) : Math.min(window.innerHeight - 12, rect.bottom + 8);
    setTooltipCoords({ top, left, placement });
  }

  function hideTooltip() {
    setTooltipCoords(null);
  }
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !pending) {
        setOpen(false);
        setError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, pending]);

  useEffect(() => {
    if (!tooltipCoords || open) return;
    const onViewportChange = () => setTooltipCoords(null);
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    return () => {
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };
  }, [tooltipCoords, open]);

  useEffect(() => {
    return () => {
      setTooltipCoords(null); // unmount cleanup
    };
  }, []);

  const actionLabel = archived ? "Unarchive" : "Archive";
  const tooltipTitle = archived
    ? "Restore vehicle from archive"
    : "Archive this vehicle";

  const tooltipBody = archived
    ? "Returns this vehicle to active admin lists and allows new bookings again. It will appear on the public /fleet page once its status is Available."
    : "Removes this vehicle from active dispatch lists, new booking forms, and the public /fleet page while preserving all past bookings, maintenance logs, and audit history. You can unarchive it anytime.";

  const implications = archived
    ? [
        "Returns this vehicle to active admin vehicle lists and calendar/dispatch views.",
        "Allows staff to allocate or create new bookings for this vehicle again.",
        "Makes it visible on the public /fleet page automatically if its status is Available (if status is On hire or Maintenance, update status after restoring).",
        "Preserves all existing booking, compliance, and audit log history.",
      ]
    : [
        "Immediately hides this vehicle from the public /fleet page and search results.",
        "Removes it from active admin vehicle lists and prevents new bookings from being assigned to it.",
        "Keeps all existing bookings, invoices, maintenance records, and audit history intact.",
        "Can be reversed anytime from the Archived filter on /admin/vehicles.",
      ];

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const res = archived
        ? await unarchiveVehicle(vehicleId)
        : await archiveVehicle(vehicleId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <div className="group/tip relative inline-flex items-center">
        <button
          type="button"
          onClick={() => {
            setError(null);
            setTooltipCoords(null);
            setOpen(true);
          }}
          ref={triggerRef}
          onMouseEnter={showTooltip}
          onMouseLeave={hideTooltip}
          onFocus={showTooltip}
          onBlur={hideTooltip}
          onPointerCancel={hideTooltip}
          aria-describedby={`archive-tip-${vehicleId}`}
          className={
            compact
              ? `inline-flex items-center gap-1 h-7 rounded-full border px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  archived
                    ? "border-bush/40 bg-bush/10 text-bush hover:bg-bush hover:text-bone"
                    : "border-warning/40 bg-warning/10 text-warning hover:bg-warning hover:text-white"
                }`
              : `inline-flex items-center gap-1.5 rounded-sm border px-3.5 py-2 text-sm font-medium transition-colors ${
                  archived
                    ? "border-bush bg-bush/10 text-bush hover:bg-bush hover:text-bone"
                    : "border-warning/50 bg-warning/10 text-warning hover:bg-warning hover:text-white"
                }`
          }
        >
          <span>{actionLabel}</span>
          <span
            aria-hidden="true"
            className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-current text-[9px] font-bold leading-none opacity-80"
          >
            ?
          </span>
        </button>

        {/* Accessible Hover + Focus Tooltip (portaled below button, viewport-clamped) */}
        {tooltipCoords && !open && typeof document !== "undefined" && createPortal(
          <div
            id={`archive-tip-${vehicleId}`}
            role="tooltip"
            style={{
              top: tooltipCoords.top,
              left: tooltipCoords.left,
              transform: tooltipCoords.placement === "above" ? "translateY(-100%)" : undefined,
            }}
            className="pointer-events-none fixed z-[105] w-80 max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-1.5rem)] overflow-y-auto whitespace-normal break-words rounded-2xl border border-[#B9F12F]/30 bg-[#0B3048] p-3.5 text-left text-xs leading-relaxed text-white shadow-2xl"
          >
            <p className="font-semibold text-white">
              {tooltipTitle} ({rego})
            </p>
            <p className="mt-1 text-[11px] text-white/85">{tooltipBody}</p>
          </div>,
          document.body
        )}
      </div>

      {open && typeof document !== "undefined" && createPortal(
<div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!pending) {
              setOpen(false);
              setError(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`archive-dialog-title-${vehicleId}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-fog bg-white p-6 text-left shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                    archived
                      ? "bg-bush/15 text-bush"
                      : "bg-warning/15 text-warning"
                  }`}
                >
                  {archived ? "Restore vehicle" : "Archive vehicle"}
                </span>
                <h2
                  id={`archive-dialog-title-${vehicleId}`}
                  className="mt-2 font-display text-xl font-semibold text-ink"
                >
                  {archived
                    ? `Unarchive ${rego}?`
                    : `Archive ${rego}?`}
                </h2>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setOpen(false);
                  setError(null);
                }}
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1 text-stone transition-colors hover:bg-bone hover:text-ink disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-stone">
              {archived
                ? "Please review what happens when you restore this vehicle:"
                : "Please review the implications before archiving this vehicle:"}
            </p>

            <ul className="mt-3.5 space-y-2 rounded-xl border border-fog bg-bone/60 p-4 text-xs leading-relaxed text-ink">
              {implications.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 font-bold ${
                      archived ? "text-bush" : "text-warning"
                    }`}
                  >
                    •
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {error && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
              >
                {error}
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setOpen(false);
                  setError(null);
                }}
                className="rounded-xl border border-fog bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={handleConfirm}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors disabled:opacity-60 ${
                  archived
                    ? "bg-bush hover:bg-bush-dark"
                    : "bg-warning hover:opacity-90"
                }`}
              >
                {pending
                  ? archived
                    ? "Unarchiving..."
                    : "Archiving..."
                  : archived
                    ? "Yes, unarchive vehicle"
                    : "Yes, archive vehicle"}
              </button>
            </div>
          </div>
        </div>,
      document.body
    )}
    </>
  );
}

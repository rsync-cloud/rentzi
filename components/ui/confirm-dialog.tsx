"use client";

import { useEffect, useRef } from "react";

export function ConfirmDialog({
  open,
  eyebrow = "CONFIRM ACTION",
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
  pending = false,
}: {
  open: boolean;
  eyebrow?: string;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  pending?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      if (!pending) onCancel();
    };
    dialog.addEventListener("cancel", handleCancel);
    return () => dialog.removeEventListener("cancel", handleCancel);
  }, [pending, onCancel]);

  return (
    <dialog
      ref={ref}
      className="m-auto w-full max-w-md rounded-3xl border border-fog bg-white p-6 text-left shadow-2xl backdrop:bg-ink/50 backdrop:backdrop-blur-2xs"
      aria-labelledby="confirm-dialog-title"
    >
      <p className={`eyebrow ${destructive ? "text-red-700" : "text-bush"}`}>{eyebrow}</p>
      <h2 id="confirm-dialog-title" className="mt-1 font-display text-xl font-semibold text-ink">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-stone">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="h-10 rounded-full border border-fog bg-bone px-4 text-xs font-semibold text-ink transition-colors hover:bg-fog/70 disabled:opacity-40"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          className={`h-10 rounded-full px-5 text-xs font-semibold text-white shadow-2xs transition-colors disabled:opacity-60 ${
            destructive
              ? "bg-red-600 hover:bg-red-700"
              : "bg-bush hover:bg-bush-dark"
          }`}
        >
          {pending ? "Working..." : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

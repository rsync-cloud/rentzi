"use client";

import { useEffect, useRef } from "react";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  pending = false,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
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
      <p className="eyebrow text-bush">CONFIRM RESERVATION</p>
      <h2 id="confirm-dialog-title" className="mt-1 font-display text-xl font-semibold text-ink">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-stone">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-fog/70 disabled:opacity-40"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          className="rounded-full bg-bush px-5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-bush-dark disabled:opacity-60"
        >
          {pending ? "Working..." : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

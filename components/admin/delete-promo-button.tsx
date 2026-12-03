"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePromoCodeAction } from "@/app/(admin)/admin/(shell)/discounts/actions";

export function DeletePromoButton({
  promoId,
  promoCode,
  usedCount = 0,
  compact = false,
}: {
  promoId: string;
  promoCode: string;
  usedCount?: number;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const inUse = usedCount > 0;
  const tooltipText = inUse
    ? `Cannot delete "${promoCode}" because it has been used ${usedCount} time${usedCount === 1 ? "" : "s"}. Deactivate it instead.`
    : `Delete "${promoCode}" permanently`;

  function onDelete() {
    if (inUse) return;
    setError(null);
    startTransition(async () => {
      const res = await deletePromoCodeAction(promoId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.push("/admin/discounts");
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={inUse || pending}
        title={tooltipText}
        aria-label={tooltipText}
        onClick={() => {
          if (!inUse) setOpen(true);
        }}
        className={
          inUse
            ? `cursor-not-allowed rounded-full border border-fog/70 bg-bone/60 ${
                compact ? "px-3 py-1 text-xs" : "px-4 py-2 text-xs"
              } font-semibold text-stone/50`
            : `rounded-full border border-rose-300 bg-rose-50 ${
                compact ? "px-3 py-1 text-xs" : "px-4 py-2 text-xs"
              } font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-50`
        }
      >
        Delete
      </button>

      {open && !inUse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 text-left shadow-xl">
            <h2 className="font-display text-lg font-semibold text-ink">
              Delete &ldquo;{promoCode}&rdquo;?
            </h2>
            <p className="mt-2 text-sm text-stone">
              This cannot be undone. Unused promo codes are removed permanently.
            </p>
            {error && (
              <p className="mt-3 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-900">
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDelete}
                disabled={pending}
                className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
              >
                {pending ? "Deleting..." : "Delete permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePromoCodeAction } from "@/app/(admin)/admin/(shell)/discounts/actions";

export function DeletePromoButton({
  promoId,
  promoCode,
}: {
  promoId: string;
  promoCode: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deletePromoCodeAction(promoId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push("/admin/discounts");
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-error hover:underline"
      >
        Delete promo code
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-semibold text-ink">
              Delete &ldquo;{promoCode}&rdquo;?
            </h2>
            <p className="mt-2 text-sm text-stone">
              This cannot be undone. If this code has any redemptions, you must
              deactivate it instead (delete is only available for unused codes).
            </p>
            {error && (
              <p className="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDelete}
                disabled={pending}
                className="rounded-sm bg-error px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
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

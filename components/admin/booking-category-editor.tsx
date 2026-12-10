"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import { updateBookingCategoryAndSendInvoice } from "@/app/(admin)/admin/(shell)/bookings/actions";

export type CategoryOption = {
  id: string;
  name: string;
  defaultDailyRate: number;
};

export function BookingCategoryEditor({
  bookingId,
  currentCategoryId,
  currentCategoryName,
  currentTotalAmount,
  rentalDays,
  categories,
  canWrite,
}: {
  bookingId: string;
  currentCategoryId: string | null;
  currentCategoryName: string;
  currentTotalAmount: number;
  rentalDays: number;
  categories: CategoryOption[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    currentCategoryId ?? categories[0]?.id ?? "",
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentCategory = useMemo(
    () => categories.find((c) => c.id === currentCategoryId) ?? null,
    [categories, currentCategoryId],
  );
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId],
  );

  const isSameCategory =
    Boolean(currentCategoryId) && selectedCategoryId === currentCategoryId;

  const estimatedDeltaCents = useMemo(() => {
    if (!selectedCategory || !currentCategory || isSameCategory) return null;
    const safeDays = Math.max(1, rentalDays);
    return (selectedCategory.defaultDailyRate - currentCategory.defaultDailyRate) * safeDays;
  }, [selectedCategory, currentCategory, isSameCategory, rentalDays]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!selectedCategoryId) {
      setFeedback({ type: "error", message: "Please select a vehicle category." });
      return;
    }
    if (isSameCategory) {
      setFeedback({
        type: "error",
        message: "Select a different vehicle category to recalculate rates and send an updated invoice.",
      });
      return;
    }

    startTransition(async () => {
      const result = await updateBookingCategoryAndSendInvoice({
        bookingId,
        newCategoryId: selectedCategoryId,
      });
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "Failed to update booking category.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: result.emailSent
          ? "Category updated, rates recalculated, and updated PDF invoice emailed to customer."
          : "Category updated and rates recalculated (no customer email in records).",
      });
      router.refresh();
    });
  }

  return (
    <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <p className="eyebrow mb-2 text-stone">CATEGORY &amp; INVOICE</p>
      <h2 className="font-display text-lg font-semibold text-ink">
        Update booked category
      </h2>
      <p className="mt-1 text-xs text-stone">
        Current: <strong className="text-ink">{currentCategoryName}</strong>. Switching categories recalculates rental rates and emails a new PDF invoice.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label
            htmlFor="booking-category-select"
            className="block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Target category
          </label>
          <select
            id="booking-category-select"
            value={selectedCategoryId}
            disabled={!canWrite || isPending}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-fog bg-bone/60 px-3 text-sm font-medium text-ink"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} — {formatNZD(cat.defaultDailyRate)}/day
              </option>
            ))}
          </select>
        </div>

        {selectedCategory && (
          <div className="space-y-1.5 rounded-xl border border-fog/80 bg-bone/50 px-3 py-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-stone">Selected daily rate</span>
              <span className="price-mono font-semibold text-ink">
                {formatNZD(selectedCategory.defaultDailyRate)} / day
              </span>
            </div>
            {estimatedDeltaCents !== null && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-stone">Est. base rate change ({Math.max(1, rentalDays)}d)</span>
                  <span
                    className={`price-mono font-semibold ${
                      estimatedDeltaCents > 0
                        ? "text-rust"
                        : estimatedDeltaCents < 0
                          ? "text-emerald-800"
                          : "text-ink"
                    }`}
                  >
                    {estimatedDeltaCents >= 0 ? "+" : "-"}
                    {formatNZD(Math.abs(estimatedDeltaCents))}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-fog/70 pt-1.5">
                  <span className="text-stone">Est. new total</span>
                  <span className="price-mono font-semibold text-ink">
                    {formatNZD(Math.max(0, currentTotalAmount + estimatedDeltaCents))}
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={!canWrite || isPending || !selectedCategoryId || isSameCategory}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-rust px-4 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-rust-dark disabled:opacity-50"
        >
          {isPending
            ? "Updating & sending invoice..."
            : isSameCategory
              ? "Category already selected"
              : "Update category & send invoice"}
        </button>

        {feedback && (
          <p
            role="status"
            className={`rounded-xl border px-3 py-2 text-xs font-medium ${
              feedback.type === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : "border-rose-300 bg-rose-50 text-rose-950"
            }`}
          >
            {feedback.message}
          </p>
        )}
      </form>
    </section>
  );
}

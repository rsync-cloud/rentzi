"use client";

import { useActionState, useState } from "react";
import { submitQuickLead, type LeadFormState } from "@/app/(customer)/fleet/actions";
import { DatePicker } from "@/components/customer/date-picker";

type Context = {
  categoryName?: string;
  categorySlug?: string;
  locationName?: string;
  transmission?: string;
  seats?: string;
};

function addDaysYmd(baseYmd: string | null, daysToAdd: number): string {
  const base = baseYmd ? new Date(`${baseYmd}T00:00:00Z`) : new Date();
  if (!baseYmd) {
    base.setUTCHours(0, 0, 0, 0);
  }
  base.setUTCDate(base.getUTCDate() + daysToAdd);
  return base.toISOString().slice(0, 10);
}

export function QuickLeadForm({ context }: { context: Context }) {
  const [state, formAction, pending] = useActionState<LeadFormState, FormData>(
    submitQuickLead,
    null,
  );
  const [pickupDate, setPickupDate] = useState<string>(() => addDaysYmd(null, 1));
  const [returnDate, setReturnDate] = useState<string>(() => addDaysYmd(addDaysYmd(null, 1), 3));
  const [clientError, setClientError] = useState<string | null>(null);

  if (state?.ok) {
    return (
      <div className="rounded-sm border border-success/40 bg-success/5 p-6">
        <p className="eyebrow text-success">REQUEST RECEIVED</p>
        <p className="mt-2 text-base font-medium text-ink">
          We&rsquo;ve got your request.
        </p>
        <p className="mt-1 text-sm leading-relaxed text-stone">
          We&rsquo;ll call you back within a few hours on{" "}
          <span className="price-mono text-ink">{state.phone}</span>.
        </p>
      </div>
    );
  }

  function handlePickupChange(nextPickup: string) {
    setPickupDate(nextPickup);
    if (!nextPickup) return;
    if (!returnDate || returnDate <= nextPickup) {
      setReturnDate(addDaysYmd(nextPickup, 3));
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const fd = new FormData(e.currentTarget);
    const nameVal = String(fd.get("fullName") ?? "").trim();
    const phoneVal = String(fd.get("phone") ?? "").trim();
    if (!nameVal || !phoneVal) {
      e.preventDefault();
      setClientError("Please enter both your name and phone number.");
      return;
    }
    setClientError(null);
  }

  const minPickupYmd = addDaysYmd(null, 0);
  const minReturnYmd = pickupDate ? addDaysYmd(pickupDate, 1) : addDaysYmd(null, 1);
  const displayError = clientError ?? (state?.ok === false ? state.error : null);

  return (
    <form action={formAction} onSubmit={handleSubmit} className="space-y-3">
      <input type="hidden" name="ctxCategoryName" value={context.categoryName ?? ""} />
      <input type="hidden" name="ctxCategorySlug" value={context.categorySlug ?? ""} />
      <input type="hidden" name="ctxLocation" value={context.locationName ?? ""} />
      <input type="hidden" name="ctxTransmission" value={context.transmission ?? ""} />
      <input type="hidden" name="ctxSeats" value={context.seats ?? ""} />
      <input type="hidden" name="pickupDate" value={pickupDate} />
      <input type="hidden" name="returnDate" value={returnDate} />

      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <div>
        <label htmlFor="lead-name" className="mb-1 block text-xs font-medium text-stone">
          Your name <span className="text-rust">*</span>
        </label>
        <input
          id="lead-name"
          name="fullName"
          maxLength={100}
          autoComplete="name"
          onChange={() => clientError && setClientError(null)}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </div>

      <div>
        <label htmlFor="lead-phone" className="mb-1 block text-xs font-medium text-stone">
          Phone <span className="text-rust">*</span>
        </label>
        <input
          id="lead-phone"
          name="phone"
          type="tel"
          maxLength={30}
          autoComplete="tel"
          placeholder="021 123 4567"
          onChange={() => clientError && setClientError(null)}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
        <p className="mt-1 text-[11px] text-stone">
          We&rsquo;ll call you back - usually within the hour.
        </p>
      </div>

      <div>
        <label htmlFor="lead-email" className="mb-1 block text-xs font-medium text-stone">
          Email <span className="text-stone/60">(optional)</span>
        </label>
        <input
          id="lead-email"
          name="email"
          type="email"
          maxLength={255}
          autoComplete="email"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </div>

      <div>
        <p className="mb-1 text-xs font-medium text-stone">
          When do you need it? <span className="text-stone/60">(optional)</span>
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DatePicker
            value={pickupDate}
            min={minPickupYmd}
            onChange={handlePickupChange}
            placeholder="Pickup date"
            ariaLabel="Preferred pickup date"
            quickMonthYear
          />
          <DatePicker
            value={returnDate}
            min={minReturnYmd}
            onChange={(d) => setReturnDate(d)}
            placeholder="Return date"
            ariaLabel="Preferred return date"
            quickMonthYear
          />
        </div>
      </div>

      <div>
        <label htmlFor="lead-message" className="mb-1 block text-xs font-medium text-stone">
          Anything else? <span className="text-stone/60">(optional)</span>
        </label>
        <textarea
          id="lead-message"
          name="message"
          rows={3}
          maxLength={500}
          placeholder="E.g. need a tow bar, travelling with two children…"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </div>

      {displayError && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {displayError}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {pending ? "Sending…" : "Ask us to check"}
      </button>

      <p className="text-[11px] leading-relaxed text-stone">
        No obligation. We&rsquo;ll call to confirm availability and pricing.
      </p>
    </form>
  );
}

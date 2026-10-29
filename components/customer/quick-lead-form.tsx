"use client";

import { useActionState } from "react";
import { submitQuickLead, type LeadFormState } from "@/app/(customer)/fleet/actions";

type Context = {
  categoryName?: string;
  categorySlug?: string;
  locationName?: string;
  transmission?: string;
  seats?: string;
};

export function QuickLeadForm({ context }: { context: Context }) {
  const [state, formAction, pending] = useActionState<LeadFormState, FormData>(
    submitQuickLead,
    null,
  );

  if (state?.ok) {
    return (
      <div className="rounded-sm border border-success/40 bg-success/5 p-6">
        <p className="eyebrow text-success">REQUEST RECEIVED</p>
        <p className="mt-2 text-base font-medium text-ink">
          We&rsquo;ve got your request.
        </p>
        <p className="mt-1 text-sm leading-relaxed text-stone">
          We&rsquo;ll call you back within one business hour on{" "}
          <span className="price-mono text-ink">{state.phone}</span>.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      {/* Context (hidden) */}
      <input type="hidden" name="ctxCategoryName" value={context.categoryName ?? ""} />
      <input type="hidden" name="ctxCategorySlug" value={context.categorySlug ?? ""} />
      <input type="hidden" name="ctxLocation" value={context.locationName ?? ""} />
      <input type="hidden" name="ctxTransmission" value={context.transmission ?? ""} />
      <input type="hidden" name="ctxSeats" value={context.seats ?? ""} />

      {/* Honeypot - must stay empty */}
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
          required
          maxLength={100}
          autoComplete="name"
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
          required
          maxLength={30}
          autoComplete="tel"
          placeholder="021 123 4567"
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
        <div className="grid grid-cols-2 gap-2">
          <input
            name="pickupDate"
            type="date"
            aria-label="Preferred pickup date"
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
          />
          <input
            name="returnDate"
            type="date"
            aria-label="Preferred return date"
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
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

      {state?.ok === false && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {state.error}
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

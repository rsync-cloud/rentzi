"use client";

import { useActionState } from "react";
import { submitInquiry, type InquiryState } from "@/app/(customer)/inquire/actions";
import { VEHICLE_NEEDS } from "@/lib/validations/inquiry";

export function InquiryForm({
  defaults,
}: {
  defaults: {
    pickupDate: string;
    returnDate: string;
    vehicleNeed: string;
    message?: string;
    defaultLocation?: string;
    source?: string;
  };
}) {
  const [state, formAction, pending] = useActionState<InquiryState, FormData>(
    submitInquiry,
    null,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="text" name="honeypot" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <input type="hidden" name="source" value={defaults.source ?? ""} />

      <div>
        <label htmlFor="fullName" className="mb-1 block text-xs font-medium text-stone">
          Full name <span className="text-rust">*</span>
        </label>
        <input id="fullName" name="fullName" required maxLength={100} autoComplete="name"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
      </div>

      <div>
        <label htmlFor="phone" className="mb-1 block text-xs font-medium text-stone">
          Phone <span className="text-rust">*</span>
        </label>
        <input id="phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" placeholder="021 123 4567"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        <p className="mt-1 text-[11px] text-stone">Primary contact - we&apos;ll call you back on this number.</p>
      </div>

      <div>
        <label htmlFor="email" className="mb-1 block text-xs font-medium text-stone">
          Email <span className="text-stone/60">(optional)</span>
        </label>
        <input id="email" name="email" type="email" maxLength={255} autoComplete="email"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="pickupDate" className="mb-1 block text-xs font-medium text-stone">
            Pickup date <span className="text-rust">*</span>
          </label>
          <input id="pickupDate" name="pickupDate" type="date" required defaultValue={defaults.pickupDate}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="returnDate" className="mb-1 block text-xs font-medium text-stone">
            Return date <span className="text-rust">*</span>
          </label>
          <input id="returnDate" name="returnDate" type="date" required defaultValue={defaults.returnDate}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
        </div>
      </div>

      <fieldset>
        <legend className="mb-1 block text-xs font-medium text-stone">
          Location <span className="text-rust">*</span>
        </legend>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="location"
              value="Auckland"
              required
              defaultChecked={defaults.defaultLocation !== "Hamilton"}
            />
            Auckland
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="location"
              value="Hamilton"
              defaultChecked={defaults.defaultLocation === "Hamilton"}
            />
            Hamilton
          </label>
        </div>
      </fieldset>

      {defaults.source === "overbook" ? (
        <input type="hidden" name="vehicleNeed" value="Other" />
      ) : (
        <div>
          <label htmlFor="vehicleNeed" className="mb-1 block text-xs font-medium text-stone">
            What do you need? <span className="text-rust">*</span>
          </label>
          <select id="vehicleNeed" name="vehicleNeed" required defaultValue={defaults.vehicleNeed}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm">
            <option value="">Select...</option>
            {VEHICLE_NEEDS.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="message" className="mb-1 block text-xs font-medium text-stone">
          Anything else? <span className="text-stone/60">(optional)</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          maxLength={500}
          defaultValue={defaults.message ?? ""}
          placeholder="E.g. need a tow bar, travelling with three children, prefer automatic..."
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>

      {state?.ok === false && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending}
        className="w-full rounded-sm bg-rust px-5 py-3 text-base font-medium text-white hover:bg-rust-dark disabled:opacity-60">
        {pending ? "Sending..." : "Send inquiry"}
      </button>

    </form>
  );
}

"use client";

import { useActionState, useState } from "react";
import { submitContact, type ContactState } from "@/app/(customer)/contact/actions";

const initialState: ContactState = null;

export function ContactForm() {
  const [state, action, pending] = useActionState(submitContact, initialState);
  const [messageLength, setMessageLength] = useState(0);

  return (
    <form action={action} className="space-y-4 rounded-sm border border-fog bg-white p-6">
      <input
        type="text"
        name="honeypot"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      <div>
        <label htmlFor="c-name" className="mb-1 block text-xs font-medium text-stone">
          Name <span className="text-rust">*</span>
        </label>
        <input
          id="c-name"
          name="fullName"
          type="text"
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </div>

      <div>
        <label htmlFor="c-phone" className="mb-1 block text-xs font-medium text-stone">
          Phone <span className="text-rust">*</span>
        </label>
        <input
          id="c-phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          placeholder="021 555 0000"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </div>

      <div>
        <label htmlFor="c-email" className="mb-1 block text-xs font-medium text-stone">
          Email <span className="text-stone/60">(optional)</span>
        </label>
        <input
          id="c-email"
          name="email"
          type="email"
          maxLength={254}
          autoComplete="email"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
      </div>

      <div>
        <label htmlFor="c-message" className="mb-1 block text-xs font-medium text-stone">
          Message <span className="text-rust">*</span>
        </label>
        <textarea
          id="c-message"
          name="message"
          rows={5}
          required
          minLength={10}
          maxLength={2000}
          onChange={(e) => setMessageLength(e.target.value.length)}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30"
        />
        <p className="mt-1 text-[11px] text-stone">
          {messageLength}/2000 characters (min 10)
        </p>
      </div>

      {state?.ok === false && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-rust px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send message"}
      </button>

      <p className="text-center text-xs text-stone">
        We reply within one business hour during opening times.
      </p>
    </form>
  );
}

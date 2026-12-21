"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { finalizeBooking } from "@/app/(customer)/booking/actions";

declare global {
  interface Window {
    __paymentInProgress?: boolean;
  }
}

const stripePromiseCache = new Map<string, Promise<Stripe | null>>();

function getStripePromise(publishableKey?: string | null) {
  const key = publishableKey?.trim();
  if (!key) return null;
  let cached = stripePromiseCache.get(key);
  if (!cached) {
    cached = loadStripe(key);
    stripePromiseCache.set(key, cached);
  }
  return cached;
}

function Inner({ bookingId, buttonLabel }: { bookingId: string; buttonLabel?: string }) {
  const router = useRouter();
  const stripe = useStripe();
  const elements = useElements();
  const submittedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [processing, setProcessing] = useState(false);

  const clearGuard = () => {
    if (typeof window !== "undefined") window.__paymentInProgress = false;
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || submittedRef.current) return;
    submittedRef.current = true;
    setProcessing(true);
    setError(null);
    if (typeof window !== "undefined") window.__paymentInProgress = true;

    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/booking/${bookingId}/confirmation`,
        },
        redirect: "if_required",
      });

      if (result.error) {
        clearGuard();
        setError(result.error.message ?? "Payment failed.");
        setProcessing(false);
        submittedRef.current = false;
        return;
      }

      if (result.paymentIntent) {
        startTransition(async () => {
          const res = await finalizeBooking(bookingId);
          if (!res.ok) {
            clearGuard();
            setError(res.error);
            setProcessing(false);
            submittedRef.current = false;
            return;
          }
          router.replace(`/booking/${bookingId}/confirmation`);
        });
        return;
      }

      clearGuard();
      setProcessing(false);
      submittedRef.current = false;
    } catch {
      clearGuard();
      setError("Network error while confirming payment. Please try again.");
      setProcessing(false);
      submittedRef.current = false;
    }
  }

  const busy = processing || pending;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PaymentElement />
      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!stripe || !elements || busy}
        className="w-full rounded-sm bg-rust px-5 py-3 text-base font-medium text-white hover:bg-rust-dark disabled:opacity-60"
      >
        {busy ? "Processing payment..." : (buttonLabel ?? "Pay now")}
      </button>
    </form>
  );
}

export function StripePaymentForm({
  clientSecret,
  bookingId,
  buttonLabel,
  publishableKey,
}: {
  clientSecret: string;
  bookingId: string;
  buttonLabel?: string;
  publishableKey?: string;
}) {
  const resolvedKey = publishableKey ?? process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  const stripePromise = useMemo(
    () => getStripePromise(resolvedKey),
    [resolvedKey],
  );

  if (!stripePromise) {
    return (
      <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
        Card payments are unavailable right now. Please refresh or contact hello@rentzi.co.nz.
      </p>
    );
  }

  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <Inner bookingId={bookingId} buttonLabel={buttonLabel} />
    </Elements>
  );
}


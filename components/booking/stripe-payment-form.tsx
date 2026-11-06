"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { finalizeBooking } from "@/app/(customer)/booking/actions";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

declare global {
  interface Window {
    __paymentInProgress?: boolean;
  }
}

function Inner({ bookingId, buttonLabel }: { bookingId: string; buttonLabel?: string }) {
  const router = useRouter();
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [processing, setProcessing] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setProcessing(true);
    setError(null);

    if (typeof window !== "undefined") window.__paymentInProgress = true;

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/booking/${bookingId}/confirmation`,
      },
      redirect: "if_required",
    });

    if (error) {
      if (typeof window !== "undefined") window.__paymentInProgress = false;
      setError(error.message ?? "Payment failed.");
      setProcessing(false);
      return;
    }

    if (paymentIntent) {
      // Payment succeeded without redirect. Finalize on server (creates Payment,
      // sets status=Confirmed, creates notifications). Consent already recorded.
      startTransition(async () => {
        const res = await finalizeBooking(bookingId);
        if (!res.ok) {
          if (typeof window !== "undefined") window.__paymentInProgress = false;
          setError(res.error);
          setProcessing(false);
          return;
        }
        router.push(`/booking/${bookingId}/confirmation`);
        router.refresh();
      });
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
        disabled={!stripe || busy}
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
}: {
  clientSecret: string;
  bookingId: string;
  buttonLabel?: string;
}) {
  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <Inner bookingId={bookingId} buttonLabel={buttonLabel} />
    </Elements>
  );
}

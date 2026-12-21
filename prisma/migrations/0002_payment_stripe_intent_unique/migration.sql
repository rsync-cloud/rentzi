-- Ensure duplicate Payment rows cannot be recorded for the same Stripe PaymentIntent
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripeIntentId_key" ON "Payment"("stripeIntentId");

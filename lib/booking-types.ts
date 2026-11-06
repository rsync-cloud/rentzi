export type PaymentMode = "full" | "deposit";

export const PAYMENT_MODES: readonly PaymentMode[] = ["full", "deposit"] as const;

export function isPaymentMode(v: unknown): v is PaymentMode {
  return typeof v === "string" && (PAYMENT_MODES as readonly string[]).includes(v);
}

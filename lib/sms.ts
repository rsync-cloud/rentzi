// Twilio SMS client using native fetch (no SDK dependency).
// Gracefully degrades: if env vars are missing OR TWILIO_TEST_MODE=true,
// logs the message body instead of sending. This makes dev, CI, and preview
// deployments fully functional without a real Twilio account.

export type SmsResult = { ok: true; sid: string } | { ok: false; error: string };

function isConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER,
  );
}

function isTestMode(): boolean {
  return process.env.TWILIO_TEST_MODE === "true";
}

/**
 * Normalize a phone number to E.164 (+64XXXXXXXXX for NZ).
 * Handles common NZ formats:
 *   021 555 0000   -> +64215550000
 *   09 555 0100    -> +6495550100
 *   +64 21 555 0000 -> +64215550000
 *   6421555000     -> +6421555000
 * Returns null if the input is not a plausible phone number.
 */
export function toE164Nz(input: string): string | null {
  if (!input) return null;
  const cleaned = input.replace(/[^\d+]/g, "");
  if (!cleaned) return null;

  if (cleaned.startsWith("+")) {
    const digits = cleaned.slice(1).replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }

  if (cleaned.startsWith("0")) {
    const withoutZero = cleaned.slice(1);
    return withoutZero.length >= 7 ? `+64${withoutZero}` : null;
  }

  if (cleaned.startsWith("64")) {
    return `+${cleaned}`;
  }

  return cleaned.length >= 8 ? `+${cleaned}` : null;
}

/**
 * Render a template string with {var} placeholders.
 * Unknown vars are left as-is (with braces) so admins notice typos.
 */
export function renderSmsTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = vars[key];
    return value !== undefined ? value : match;
  });
}

/** All placeholders available to SMS templates. */
export const SMS_TEMPLATE_VARS = [
  "name",
  "reference",
  "vehicle",
  "pickupDate",
  "pickupTime",
  "pickupLocation",
  "returnDate",
  "returnTime",
  "returnLocation",
  "phone",
] as const;

/**
 * Send an SMS via Twilio. In test mode (or when unconfigured), logs instead
 * of sending and returns a stub SID so callers behave identically.
 */
export async function sendSms(to: string, body: string): Promise<SmsResult> {
  if (isTestMode() || !isConfigured()) {
    console.log("[sms:test]", {
      to,
      body,
      mode: isTestMode() ? "test_mode" : "unconfigured",
    });
    return { ok: true, sid: `test_${Date.now()}` };
  }

  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const from = process.env.TWILIO_FROM_NUMBER!;

  const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[sms] Twilio non-2xx:", res.status, text.slice(0, 300));
      return { ok: false, error: `Twilio ${res.status}` };
    }

    const data = (await res.json()) as { sid?: string };
    if (!data.sid) {
      return { ok: false, error: "No SID in Twilio response" };
    }
    return { ok: true, sid: data.sid };
  } catch (e) {
    console.error("[sms] Twilio request failed:", e);
    return { ok: false, error: "SMS request failed" };
  }
}

/**
 * Whether SMS is a real option the customer should see.
 * - If Twilio keys are present: yes (real sends).
 * - If TWILIO_TEST_MODE=true and not production: yes (dev testing).
 * - Otherwise: no (would log but not send, so hide the UI).
 */
export function isSmsAvailable(): boolean {
  if (isConfigured()) return true;
  return isTestMode() && process.env.NODE_ENV !== "production";
}

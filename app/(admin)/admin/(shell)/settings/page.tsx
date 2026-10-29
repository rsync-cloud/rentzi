import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { getDiscountRule, getLengthDiscountTiers } from "@/lib/discounts";
import {
  getBookingHoldMinutes, getBookingBufferMinutes,
  getBookingResumeHours,
  getOneWayFeeCents,
  getMinDriverAge,
  getMaxBookingWindowDays,
  getSearchTimeRange,
} from "@/lib/settings";
import { BusinessHoursForm } from "@/components/admin/business-settings-form";
import { OutOfHoursFeeForm } from "@/components/admin/out-of-hours-fee-form";
import { DiscountSettingsForm } from "@/components/admin/discount-settings-form";
import { LengthDiscountForm } from "@/components/admin/length-discount-form";
import { OperationalSettingsForm } from "@/components/admin/operational-settings-form";
import { SettingsTabs } from "@/components/admin/settings-tabs";

export const metadata = { title: "Business settings · Admin" };

export default async function SettingsPage() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    redirect(
      auth.reason === "unauthenticated"
        ? "/admin/login"
        : auth.reason === "mfa_required"
        ? "/admin/mfa"
        : "/admin",
    );
  }

  const [
    hours,
    ooh,
    lastMinuteRule,
    earlyBirdRule,
    lengthRule,
    lengthTiers,
    bookingHoldMinutes,
    bookingResumeHours,
    oneWayFeeCents,
    minDriverAge,
    maxBookingWindowDays,
    searchTimeRange,
    bookingBufferMinutes,
  ] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "businessHours" } }),
    prisma.setting.findUnique({ where: { key: "outOfHoursFee" } }),
    getDiscountRule("LastMinute"),
    getDiscountRule("EarlyBird"),
    prisma.discountRule.findFirst({ where: { type: "Length" } }),
    getLengthDiscountTiers(),
    getBookingHoldMinutes(),
    getBookingResumeHours(),
    getOneWayFeeCents(),
    getMinDriverAge(),
    getMaxBookingWindowDays(),
    getSearchTimeRange(),
    getBookingBufferMinutes(),
  ]);

  const businessHoursJson = (hours?.valueJson ?? {}) as Record<string, unknown>;
  const hasBusinessHours = Object.keys(businessHoursJson).length > 0;
  const oohFeeCents = ((ooh?.valueJson ?? {}) as { amountCents?: number }).amountCents ?? 5000;

  // ── Tab summaries ──
  const activeDiscountParts: string[] = [];
  if (lengthRule?.active) activeDiscountParts.push(`Length ${lengthTiers.length} tier${lengthTiers.length === 1 ? "" : "s"}`);
  if (earlyBirdRule.active && earlyBirdRule.config) activeDiscountParts.push(`Early-bird ${earlyBirdRule.config.type === "Percent" ? `${earlyBirdRule.config.value}%` : `$${(earlyBirdRule.config.value / 100).toFixed(2)}`}`);
  if (lastMinuteRule.active && lastMinuteRule.config) activeDiscountParts.push(`Last-minute ${lastMinuteRule.config.type === "Percent" ? `${lastMinuteRule.config.value}%` : `$${(lastMinuteRule.config.value / 100).toFixed(2)}`}`);
  const discountsSummary = activeDiscountParts.length > 0 ? activeDiscountParts.join(" · ") : "All discounts disabled";

  const businessHoursSummary = hasBusinessHours
    ? `${Object.keys(businessHoursJson).length} locations · OOH fee $${(oohFeeCents / 100).toFixed(2)}/event`
    : "Not configured";

  const operationalSummary = `Hold ${bookingHoldMinutes} min · One-way $${(oneWayFeeCents / 100).toFixed(2)} · Min age ${minDriverAge}`;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <p className="eyebrow">ADMIN SETTINGS</p>
        <h1 className="mt-2 text-3xl text-ink">Business settings</h1>
        <p className="mt-2 text-sm text-stone">
          Super Admin only. All changes are logged and apply immediately to new bookings.
        </p>
      </header>

      <SettingsTabs
        summary={{
          discounts: discountsSummary,
          businessHours: businessHoursSummary,
          operational: operationalSummary,
        }}
        discounts={
          <>
            <p className="text-sm text-stone">
              Only one discount applies per booking - the one with the highest value wins.
            </p>
            <div className="grid gap-6 md:grid-cols-2">
              <DiscountSettingsForm
                key={`lm-${JSON.stringify({ active: lastMinuteRule.active, config: lastMinuteRule.config })}`}
                type="LastMinute"
                initial={{
                  active: lastMinuteRule.active,
                  discountType: lastMinuteRule.config?.type ?? "Percent",
                  value: lastMinuteRule.config?.value ?? 500,
                  maxHoursBefore: lastMinuteRule.config?.maxHoursBefore ?? 48,
                }}
              />
              <DiscountSettingsForm
                key={`eb-${JSON.stringify({ active: earlyBirdRule.active, config: earlyBirdRule.config })}`}
                type="EarlyBird"
                initial={{
                  active: earlyBirdRule.active,
                  discountType: earlyBirdRule.config?.type ?? "Percent",
                  value: earlyBirdRule.config?.value ?? 1000,
                  minDaysAhead: earlyBirdRule.config?.minDaysAhead ?? 30,
                }}
              />
            </div>
            <LengthDiscountForm
              key={`length-${JSON.stringify({ active: lengthRule?.active, tiers: lengthTiers })}`}
              initial={{
                active: lengthRule?.active ?? false,
                tiers:
                  lengthTiers.length > 0
                    ? lengthTiers
                    : [
                        { minDays: 4, type: "Percent", value: 10 },
                        { minDays: 7, type: "Percent", value: 15 },
                        { minDays: 14, type: "Percent", value: 20 },
                        { minDays: 28, type: "Percent", value: 25 },
                      ],
              }}
            />
          </>
        }
        businessHours={
          <>
            {!hasBusinessHours && (
              <p className="rounded-sm border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
                Business hours are not configured. Defaults are pre-populated below - review and save to activate.
              </p>
            )}
            <BusinessHoursForm
              key={`hours-${JSON.stringify(businessHoursJson)}`}
              initialHours={
                hasBusinessHours
                  ? businessHoursJson
                  : {
                      Auckland: {
                        mon: ["07:00", "21:00"],
                        tue: ["07:00", "21:00"],
                        wed: ["07:00", "21:00"],
                        thu: ["07:00", "21:00"],
                        fri: ["07:00", "21:00"],
                        sat: ["08:00", "18:00"],
                        sun: ["09:00", "17:00"],
                      },
                      Hamilton: {
                        mon: ["07:00", "20:00"],
                        tue: ["07:00", "20:00"],
                        wed: ["07:00", "20:00"],
                        thu: ["07:00", "20:00"],
                        fri: ["07:00", "20:00"],
                        sat: ["08:00", "17:00"],
                        sun: ["09:00", "16:00"],
                      },
                    }
              }
            />
            <OutOfHoursFeeForm
              key={`ooh-${JSON.stringify(ooh?.valueJson)}`}
              initialFeeCents={oohFeeCents}
            />
          </>
        }
        operational={
          <OperationalSettingsForm
            key={`ops-${JSON.stringify({
              hold: bookingHoldMinutes,
              resume: bookingResumeHours,
              fee: oneWayFeeCents,
              age: minDriverAge,
              window: maxBookingWindowDays,
              min: searchTimeRange.min,
              max: searchTimeRange.max,
            })}`}
            initial={{
              bookingHoldMinutes,
              bookingResumeHours,
              oneWayFeeCents,
              minDriverAge,
              maxBookingWindowDays,
              searchTimeMin: searchTimeRange.min,
              searchTimeMax: searchTimeRange.max,
              bookingBufferMinutes,
            }}
          />
        }
      />
    </div>
  );
}

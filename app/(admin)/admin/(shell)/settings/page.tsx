export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { getDiscountRule, getLengthDiscountTiers, getSpecialDiscountRules } from "@/lib/discounts";
import {
  getBookingHoldMinutes,
  getBookingBufferMinutes,
  getBookingResumeHours,
  getOneWayFeeCents,
  getMinDriverAge,
  getMaxBookingWindowDays,
  getSearchTimeRange,
  getBusinessInfo,
  getGstRate,
  getCancellationPolicy,
  getQuoteValidityDays,
  getGracePeriodMinutes,
  getSmsSettings,
  getReservationSettings,
  getCancellationRefundSettings,
} from "@/lib/settings";
import { BusinessHoursForm } from "@/components/admin/business-settings-form";
import { OutOfHoursFeeForm } from "@/components/admin/out-of-hours-fee-form";
import { DiscountSettingsForm } from "@/components/admin/discount-settings-form";
import { LengthDiscountForm } from "@/components/admin/length-discount-form";
import { SpecialDiscountForm } from "@/components/admin/special-discount-form";
import { CollapsibleDiscountCard } from "@/components/admin/collapsible-discount-card";
import { OperationalSettingsForm } from "@/components/admin/operational-settings-form";
import { BusinessInfoForm } from "@/components/admin/business-info-form";
import { PolicySettingsForm } from "@/components/admin/policy-settings-form";
import { SmsSettingsForm } from "@/components/admin/sms-settings-form";
import { HeroSettingsForm } from "@/components/admin/hero-settings-form";
import { InsuranceSettingsForm } from "@/components/admin/insurance-settings-form";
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
    gracePeriodMinutes,
    businessInfo,
    gstRate,
    cancellationPolicy,
    quoteValidityDays,
    smsSettings,
    reservationSettings,
    cancellationRefundSettings,
    heroSetting,
    featuredSetting,
    activeHeroCategories,
    insuranceTiers,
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
    getGracePeriodMinutes(),
    getBusinessInfo(),
    getGstRate(),
    getCancellationPolicy(),
    getQuoteValidityDays(),
    getSmsSettings(),
    getReservationSettings(),
    getCancellationRefundSettings(),
    prisma.setting.findUnique({ where: { key: "heroCategorySlugs" } }),
    prisma.setting.findUnique({ where: { key: "featuredCategorySlugs" } }),
    prisma.vehicleCategory.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, vehicleType: true },
    }),
    prisma.insuranceTier.findMany({
      orderBy: [{ pricePerDay: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const businessHoursJson = (hours?.valueJson ?? {}) as Record<string, unknown>;
  const hasBusinessHours = Object.keys(businessHoursJson).length > 0;
  const oohFeeCents = ((ooh?.valueJson ?? {}) as { amountCents?: number }).amountCents ?? 5000;

  // -- Tab summaries --
  const activeDiscountParts: string[] = [];
  if (lengthRule?.active) activeDiscountParts.push(`Length ${lengthTiers.length} tier${lengthTiers.length === 1 ? "" : "s"}`);
  if (earlyBirdRule.active && earlyBirdRule.config) activeDiscountParts.push(`Early-bird ${earlyBirdRule.config.type === "Percent" ? `${earlyBirdRule.config.value}%` : `$${(earlyBirdRule.config.value / 100).toFixed(2)}`}`);
  if (lastMinuteRule.active && lastMinuteRule.config) activeDiscountParts.push(`Last-minute ${lastMinuteRule.config.type === "Percent" ? `${lastMinuteRule.config.value}%` : `$${(lastMinuteRule.config.value / 100).toFixed(2)}`}`);
  const specialRules = await getSpecialDiscountRules();
  const bookingWindowRules = specialRules.filter((r) => r.slotType.startsWith("BookingWindow"));
  const dayOfWeekRules = specialRules.filter((r) => r.slotType.startsWith("DayOfWeek"));
  const pickupSeasonRules = specialRules.filter((r) => r.slotType.startsWith("PickupSeason"));

  for (const sr of specialRules) {
    if (sr.active && sr.config.value > 0) {
      const val = sr.config.type === "Percent"
        ? `${sr.config.value}%`
        : `${(sr.config.value / 100).toFixed(2)}`;
      activeDiscountParts.push(`${sr.config.title}: ${val} off`);
    }
  }
  const discountsSummary = activeDiscountParts.length > 0 ? activeDiscountParts.join(" · ") : "All discounts disabled";

  const businessHoursSummary = hasBusinessHours
    ? `${Object.keys(businessHoursJson).length} locations · OOH fee $${(oohFeeCents / 100).toFixed(2)}/event`
    : "Not configured";

  const operationalSummary = `Hold ${bookingHoldMinutes} min · Buffer ${bookingBufferMinutes} min · Grace ${gracePeriodMinutes} min · Deposit ${reservationSettings.depositPercent}% · Strict ${reservationSettings.strictReservationMode ? "ON" : "OFF"}`;

  const businessInfoSummary = businessInfo.name || businessInfo.gstNumber
    ? `${businessInfo.name || "(no name)"} · ${(gstRate * 100).toFixed(0)}% GST`
    : "Not configured";

  const policySummary = `${cancellationPolicy.tiers.map((t) => t.refundPercent).join("/")}% tiers · Quotes ${quoteValidityDays}d`;

  const smsConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER,
  );
  const smsParts: string[] = [];
  if (smsSettings.pickupEnabled) smsParts.push(`Pickup ${smsSettings.pickupHoursBefore}h`);
  if (smsSettings.returnEnabled) smsParts.push(`Return ${smsSettings.returnHoursBefore}h`);
  const savedHeroSlugs = Array.isArray(heroSetting?.valueJson)
    ? (heroSetting.valueJson as unknown[]).map(String).filter(Boolean).slice(0, 2)
    : [];
  const savedFeaturedSlugs = Array.isArray(featuredSetting?.valueJson)
    ? (featuredSetting.valueJson as unknown[]).map(String).filter(Boolean).slice(0, 5)
    : [];
  const heroSummary = `Hero ${savedHeroSlugs.length || 2}/2 · Featured ${savedFeaturedSlugs.length || 5}/5`;

  const smsSummary = smsParts.length > 0
    ? smsParts.join(" · ")
    : "All SMS off";

  const activeInsuranceNames = insuranceTiers.filter((t) => t.active).map((t) => t.name);
  const insuranceSummary = activeInsuranceNames.length > 0
    ? `${activeInsuranceNames.length} active · ${activeInsuranceNames.join(" / ")}`
    : "No active tiers";

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header className="rounded-2xl border border-white/10 bg-gradient-to-r from-[#0B3048] via-[#0C3C57] to-[#0E5468] p-6 text-white shadow-[0_14px_34px_-16px_rgba(11,48,72,0.5)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
            Admin Settings
          </p>
          <span className="rounded-full bg-[#B9F12F] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0B3048]">
            Super Admin
          </span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white md:text-3xl">
          Business settings
        </h1>
        <p className="mt-1.5 text-sm text-white/75">
          All changes are audit-logged and apply immediately to new bookings.
        </p>
      </header>

      <SettingsTabs
        summary={{
          discounts: discountsSummary,
          businessHours: businessHoursSummary,
          operational: operationalSummary,
          businessInfo: businessInfoSummary,
          policy: policySummary,
          sms: smsSummary,
          heroshot: heroSummary,
          insurance: insuranceSummary,
        }}
        discounts={
          <>
            <div className="flex flex-col gap-1.5 rounded-2xl border border-[#0B3048]/15 bg-gradient-to-r from-[#0B3048] to-[#0E5468] px-5 py-4 text-white shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-2 w-2 rounded-full bg-[#B9F12F]" />
                <h2 className="text-sm font-extrabold tracking-tight text-white">
                  Automatic Booking Discounts
                </h2>
                <span className="rounded-full bg-[#B9F12F] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0B3048]">
                  Highest Value Wins
                </span>
              </div>
              <p className="text-xs font-medium text-white/85">
                All 9 discounts below are applied automatically with no promo code required. Only one discount applies per booking — the one with the highest value wins.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B3048]">Multi-Day Rental Discount</h3>
                <p className="text-xs text-stone">
                  Automatic tiered discounts based on total rental length.
                </p>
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
            </div>

            <div className="space-y-3 border-t border-fog pt-4">
              <div>
                <h3 className="text-sm font-bold text-[#0B3048]">Lead-Time Discounts</h3>
                <p className="text-xs text-stone">
                  Automatic discounts for short-notice or advance bookings.
                </p>
              </div>
              <div className="grid items-start gap-4 md:grid-cols-2">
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
            </div>

            <div className="space-y-3 pt-4 border-t border-fog">
              <div>
                <h3 className="text-sm font-bold text-[#0B3048]">Booking Window Discounts</h3>
                <p className="text-xs text-stone">
                  Applies to bookings made between the selected dates (NZ local time).
                </p>
              </div>
              <div className="grid items-start gap-4 md:grid-cols-2">
                {bookingWindowRules.map((rule, i) => (
                  <SpecialDiscountForm
                    key={rule.slotType}
                    rule={rule}
                    heading={`Booking Window #${i + 1}`}
                    description="Applies when the booking is placed within this date range."
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-fog">
              <div>
                <h3 className="text-sm font-bold text-[#0B3048]">Day-of-Week Discounts</h3>
                <p className="text-xs text-stone">
                  Applies when pick-up only, return only, or both fall on selected weekdays.
                </p>
              </div>
              <div className="grid items-start gap-4 md:grid-cols-2">
                {dayOfWeekRules.map((rule, i) => (
                  <SpecialDiscountForm
                    key={rule.slotType}
                    rule={rule}
                    heading={`Day-of-Week #${i + 1}`}
                    description="Choose weekdays and whether pick-up, return, or both must match."
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-fog">
              <div>
                <h3 className="text-sm font-bold text-[#0B3048]">Pickup Season Discounts</h3>
                <p className="text-xs text-stone">
                  Applies when the pick-up date falls within the selected season range (supports year-wrap like Dec–Jan).
                </p>
              </div>
              <div className="grid items-start gap-4 md:grid-cols-2">
                {pickupSeasonRules.map((rule, i) => (
                  <SpecialDiscountForm
                    key={rule.slotType}
                    rule={rule}
                    heading={`Pickup Season #${i + 1}`}
                    description="Applies when the trip pick-up date falls in this seasonal window."
                  />
                ))}
              </div>
            </div>
          </>
        }
        businessHours={
          <>
            {!hasBusinessHours && (
              <p className="rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
                Business hours are not configured. Defaults are pre-populated below - review and save to activate.
              </p>
            )}
            <OutOfHoursFeeForm
              key={`ooh-${JSON.stringify(ooh?.valueJson)}`}
              initialFeeCents={oohFeeCents}
            />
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
              buffer: bookingBufferMinutes,
              grace: gracePeriodMinutes,
              deposit: reservationSettings.depositPercent,
              expiry: reservationSettings.reservationExpiryHours,
              strict: reservationSettings.strictReservationMode,
              autoRefund: cancellationRefundSettings.autoRefundOnCustomerCancel,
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
              gracePeriodMinutes,
              depositPercent: reservationSettings.depositPercent,
              reservationExpiryHours: reservationSettings.reservationExpiryHours,
              strictReservationMode: reservationSettings.strictReservationMode,
              autoRefundOnCustomerCancel: cancellationRefundSettings.autoRefundOnCustomerCancel,
            }}
          />
        }
        businessInfo={
          <>
            {!businessInfo.name && (
              <p className="rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
                Business details are not configured. Receipts, invoices, and staff notifications will use placeholder text until you fill this in.
              </p>
            )}
            <BusinessInfoForm
              key={`business-${JSON.stringify({ ...businessInfo, gstRate })}`}
              initial={{
                name: businessInfo.name,
                gstNumber: businessInfo.gstNumber,
                email: businessInfo.email,
                phone: businessInfo.phone,
                ownerEmail: businessInfo.ownerEmail,
                gstRatePercent: gstRate * 100,
              }}
            />
          </>
        }
        policy={
          <PolicySettingsForm
            key={`policy-${JSON.stringify({ tiers: cancellationPolicy.tiers, quoteValidityDays })}`}
            initial={{
              tiers:
                cancellationPolicy.tiers.length === 3
                  ? cancellationPolicy.tiers
                  : [
                      { minHoursBefore: 48, refundPercent: 100, label: "48+ hours before pickup" },
                      { minHoursBefore: 24, refundPercent: 50, label: "24-48 hours before pickup" },
                      { minHoursBefore: 0, refundPercent: 0, label: "Under 24 hours before pickup" },
                    ],
              quoteValidityDays,
            }}
          />
        }
        heroshot={
          <HeroSettingsForm
            key={`hero-${savedHeroSlugs.join(",")}-${savedFeaturedSlugs.join(",")}`}
            activeCategories={activeHeroCategories}
            initialHeroSlugs={savedHeroSlugs}
            initialFeaturedSlugs={savedFeaturedSlugs}
          />
        }
        sms={
          <SmsSettingsForm
            key={`sms-${JSON.stringify(smsSettings)}`}
            initial={{
              pickupEnabled: smsSettings.pickupEnabled,
              pickupHoursBefore: smsSettings.pickupHoursBefore,
              pickupTemplate: smsSettings.pickupTemplate,
              returnEnabled: smsSettings.returnEnabled,
              returnHoursBefore: smsSettings.returnHoursBefore,
              returnTemplate: smsSettings.returnTemplate,
              isConfigured: smsConfigured,
              testMode: process.env.TWILIO_TEST_MODE === "true",
            }}
          />
        }
        insurance={
          <InsuranceSettingsForm
            key={`insurance-${JSON.stringify(insuranceTiers)}`}
            initialTiers={insuranceTiers.map((t) => ({
              id: t.id,
              name: t.name,
              pricePerDay: t.pricePerDay,
              excess: t.excess,
              bond: t.bond,
              inclusions: parseStringArray(t.inclusions),
              popular: t.popular,
              active: t.active,
            }))}
          />
        }
      />
    </div>
  );
}

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { requireBookingAccess } from "@/lib/booking-access";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { InsuranceForm } from "@/components/booking/insurance-form";
import { ExtrasForm, type OohInfo } from "@/components/booking/extras-form";
import { Step1Continue } from "@/components/booking/step1-continue";
import { OneWayToggle } from "@/components/booking/one-way-toggle";
import {
  computeOutOfHoursFee,
  getBusinessHours,
  getOutOfHoursFeeCents,
} from "@/lib/business-hours";
import { computeDays } from "@/lib/pricing";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";
import { getOneWayFeeCents } from "@/lib/settings";

export default async function BookingStep1({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      items: true,
    },
  });
  if (!booking || !booking.vehicle) notFound();

  const [
    extras,
    tiers,
    oohData,
    businessHoursRaw,
    oohFeePerEvent,
    _pricing,
    allLocations,
    oneWayFeeCents,
  ] = await Promise.all([
    prisma.extra.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.insuranceTier.findMany({
      where: { active: true },
      orderBy: { pricePerDay: "desc" },
    }),
    computeOutOfHoursFee({
      pickupAt: booking.pickupDate,
      returnAt: booking.returnDate,
      pickupLocationName: booking.pickupLocation.name,
      returnLocationName: booking.returnLocation.name,
    }),
    getBusinessHours(),
    getOutOfHoursFeeCents(),
    getBookingPricingForDisplay(id),
    prisma.location.findMany({
      where: { active: true },
      select: { id: true, name: true },
    }),
    getOneWayFeeCents(),
  ]);

  const tier = booking.insuranceTierId
    ? tiers.find((t) => t.id === booking.insuranceTierId) ?? null
    : null;

  const days = computeDays(booking.pickupDate, booking.returnDate);

  const dayLabels: Array<{
    key: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
    label: string;
  }> = [
    { key: "mon", label: "Monday" },
    { key: "tue", label: "Tuesday" },
    { key: "wed", label: "Wednesday" },
    { key: "thu", label: "Thursday" },
    { key: "fri", label: "Friday" },
    { key: "sat", label: "Saturday" },
    { key: "sun", label: "Sunday" },
  ];

  const relevantLocationNames = new Set([
    booking.pickupLocation.name,
    booking.returnLocation.name,
  ]);

  const businessHoursDisplay = Object.entries(businessHoursRaw)
    .filter(([locationName]) => relevantLocationNames.has(locationName))
    .map(([locationName, hoursMap]) => ({
      locationName,
      days: dayLabels.map(({ key, label }) => {
        const range = hoursMap[key];
        return {
          label,
          hours: range ? `${range[0]} - ${range[1]}` : "Closed",
        };
      }),
    }));

  const otherLocation =
    allLocations.find((l) => l.id !== booking.pickupLocationId) ?? null;
  const isOneWay = booking.returnLocationId !== booking.pickupLocationId;

  const oohInfo: OohInfo = {
    pickupOoh: oohData.pickupOoh,
    returnOoh: oohData.returnOoh,
    feeCents: oohData.feeCents,
    feePerEventCents: oohFeePerEvent,
    pickupFormatted: `${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}`,
    returnFormatted: `${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}`,
    pickupLocationName: booking.pickupLocation.name,
    returnLocationName: booking.returnLocation.name,
    businessHoursDisplay,
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
      <ProgressBar current={1} />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <section className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
            <p className="eyebrow">STEP 1 OF 3 - COVER</p>
            <h1 className="mt-1.5 text-2xl font-semibold text-ink">Choose your cover</h1>
            <p className="mt-1.5 text-sm text-stone">
              Select one protection tier for your trip. Limited is included by default.
            </p>
            <div className="mt-5">
              <InsuranceForm
                bookingId={booking.id}
                tiers={tiers}
                initial={booking.insuranceTierId}
                days={days}
                hideContinueButton
              />
            </div>
          </section>

          <section className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
            <p className="eyebrow">DROP-OFF BRANCH</p>
            <h2 className="mt-1.5 text-xl font-semibold text-ink">Return location</h2>
            <p className="mt-1.5 text-sm text-stone">
              Return to a different branch for {formatNZD(oneWayFeeCents)}.
            </p>
            <div className="mt-4">
              <OneWayToggle
                bookingId={booking.id}
                pickupLocationName={booking.pickupLocation.name}
                otherLocationName={otherLocation?.name ?? null}
                isOneWay={isOneWay}
                feeCents={oneWayFeeCents}
                vehicleOneWayEligible={booking.vehicle.oneWayEligible}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
            <p className="eyebrow">ADD-ONS</p>
            <h2 className="mt-1.5 text-xl font-semibold text-ink">Optional extras</h2>
            <p className="mt-1.5 text-sm text-stone">
              Add child seats, GPS, or additional drivers only if you need them.
            </p>
            <div className="mt-4">
              <ExtrasForm
                bookingId={booking.id}
                extras={extras}
                initial={booking.items.map((i) => ({
                  extraId: i.extraId,
                  quantity: i.quantity,
                }))}
                oohInfo={oohInfo}
                hideContinueButton
              />
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <Step1Continue bookingId={booking.id} />
            <Link
              href={`/fleet/${booking.vehicle.category.slug}/${booking.vehicle.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
            >
              View car details
            </Link>
          </div>
        </div>

        <SummarySidebar
          booking={booking}
          vehicle={booking.vehicle}
          pickupLocation={booking.pickupLocation}
          returnLocation={booking.returnLocation}
          insuranceTier={tier}
          breakdown={_pricing?.breakdown}
        />
      </div>
    </div>
  );
}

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

  // One-way support: find the alternate active location (if any) so we can
  // offer "Return at <other>". Currently two locations (Auckland, Hamilton).
  const allLocations = await prisma.location.findMany({
    where: { active: true },
    select: { id: true, name: true },
  });
  const otherLocation = allLocations.find((l) => l.id !== booking.pickupLocationId) ?? null;
  const isOneWay = booking.returnLocationId !== booking.pickupLocationId;

  // One-way fee from admin settings (defaults to $75 if not configured)
  const { getOneWayFeeCents } = await import("@/lib/settings");
  const oneWayFeeCents = await getOneWayFeeCents();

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
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={1} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <section>
            <h2 className="text-xl text-ink">Choose your cover</h2>
            <p className="mt-2 max-w-xl text-sm text-stone">
              Exactly one tier per booking. Limited is the default.
            </p>
            <div className="mt-4">
              <InsuranceForm
                bookingId={booking.id}
                tiers={tiers}
                initial={booking.insuranceTierId}
                days={days}
                hideContinueButton
              />
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-xl text-ink">Return Location</h2>
            <p className="mt-2 max-w-xl text-sm text-stone">
              Return to a different location for {formatNZD(oneWayFeeCents)}.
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

          <section className="mt-10">
            <h2 className="text-xl text-ink">Add extras</h2>
            <p className="mt-2 max-w-xl text-sm text-stone">
              Optional add-ons. Skip anything you don&apos;t need.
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

          <div className="mt-8 flex flex-wrap gap-3">
            <Step1Continue bookingId={booking.id} />
            <Link
              href={`/fleet/${booking.vehicle.category.slug}/${booking.vehicle.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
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

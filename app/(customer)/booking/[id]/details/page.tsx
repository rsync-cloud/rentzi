export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { requireBookingAccess } from "@/lib/booking-access";
import { getCurrentUser } from "@/lib/auth/customer";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { DriverForm, type ProfileDefaults } from "@/components/booking/driver-form";
import { isSmsAvailable } from "@/lib/sms";

export default async function BookingStep4({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  const [booking, user] = await Promise.all([
    prisma.booking.findUnique({
      where: { id },
      include: {
        vehicle: { include: { category: true } },
        category: true,
        pickupLocation: true,
        returnLocation: true,
      },
    }),
    getCurrentUser(),
  ]);
  if (!booking) notFound();

  const [customer, categories, tier, additionalDriverExtra, _pricing] = await Promise.all([
    user ? prisma.customer.findUnique({ where: { userId: user.id } }) : Promise.resolve(null),
    prisma.vehicleCategory.findMany({
      where: { active: true },
      orderBy: { defaultDailyRate: "asc" },
      select: { id: true, name: true, defaultDailyRate: true },
    }),
    booking.insuranceTierId
      ? prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId } })
      : Promise.resolve(null),
    prisma.extra.findFirst({
      where: { name: "Additional driver", active: true },
      select: { pricePerDay: true },
    }),
    getBookingPricingForDisplay(id),
  ]);

  let profileDefaults: ProfileDefaults | null = null;
  if (user) {
    profileDefaults = {
      email: user.email ?? "",
      firstName: customer?.firstName ?? "",
      lastName: customer?.lastName ?? "",
      phone: customer?.phone ?? "",
      dob: customer?.dob ? customer.dob.toISOString().slice(0, 10) : "",
      licenceNumber: customer?.licenceNumber ?? "",
      licenceCountry: customer?.licenceCountry ?? "NZ",
      licenceClass: customer?.licenceClass ?? "Full",
      licenceExpiry: customer?.licenceExpiry
        ? customer.licenceExpiry.toISOString().slice(0, 10)
        : "",
      address1: customer?.address1 ?? "",
      address2: customer?.address2 ?? "",
      city: customer?.city ?? "",
      postcode: customer?.postcode ?? "",
      country: customer?.country ?? "NZ",
    };
  }
  const { computeDays } = await import("@/lib/pricing");
  const rentalDays = computeDays(booking.pickupDate, booking.returnDate);

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-10 md:px-6 md:py-14">
      <ProgressBar current={2} />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs">
            <p className="eyebrow flex items-center gap-3">
              <Link href={`/booking/${booking.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-[#0B3048]/20 bg-[#0B3048]/8 px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-[#0B3048] transition-all hover:border-[#0B3048] hover:bg-[#0B3048] hover:text-[#F2F0EA] dark:border-[#B9F12F]/40 dark:bg-[#071E2E] dark:text-[#B9F12F] dark:hover:border-[#B9F12F] dark:hover:bg-[#B9F12F] dark:hover:text-[#071E2E]">
                &larr; Your rental
              </Link>
              <span>STEP 2 OF 3</span>
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-ink">Driver details</h1>

            <div className="mt-6">
              <DriverForm
                bookingId={booking.id}
                smsAvailable={isSmsAvailable()}
                profileDefaults={profileDefaults}
                additionalDriverDailyRate={additionalDriverExtra?.pricePerDay ?? 1000}
                days={rentalDays}
                initial={{
                  driver: (booking.driverJson ?? {}) as Record<string, string>,
                  driver2: (booking.driver2Json ?? null) as Record<string, unknown> | null,
                  smsOptIn: booking.smsOptIn,
                }}
              />
            </div>
          </div>

          {!user && (
            <div className="rounded-2xl border border-fog bg-white p-5 shadow-2xs">
              <p className="text-sm font-semibold text-ink">Have an account?</p>
              <p className="mt-1 text-xs leading-relaxed text-stone">
                Sign in to keep all your bookings in one place and receive member perks.
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <Link
                  href={`/login?next=/booking/${booking.id}/details`}
                  className="rounded-lg border border-ink px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
                >
                  Sign in
                </Link>
                <Link
                  href={`/signup?next=/booking/${booking.id}/details`}
                  className="rounded-lg border border-fog bg-bone px-4 py-2 text-xs font-semibold text-stone transition-colors hover:border-stone hover:text-ink"
                >
                  Create account
                </Link>
              </div>
            </div>
          )}

          {user && profileDefaults && (
            <div className="rounded-2xl border border-bush/40 bg-bush/5 p-4">
              <p className="text-xs text-ink">
                <strong>Signed in as {user.email}.</strong> We pre-filled details from your profile. Review and complete any missing fields.
              </p>
            </div>
          )}
        </div>

        <SummarySidebar
          booking={booking}
          vehicle={booking.vehicle}
          category={booking.category}
          pickupLocation={booking.pickupLocation}
          returnLocation={booking.returnLocation}
          insuranceTier={tier}
          breakdown={_pricing?.breakdown}
          categories={categories}
          allowModify
        />
      </div>
    </div>
  );
}

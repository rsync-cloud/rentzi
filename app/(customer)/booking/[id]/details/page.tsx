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
      include: { vehicle: { include: { category: true } }, pickupLocation: true, returnLocation: true },
    }),
    getCurrentUser(),
  ]);
  if (!booking || !booking.vehicle) notFound();

  // If the user is signed in, fetch their Customer record for autofill
  let profileDefaults: ProfileDefaults | null = null;
  if (user) {
    const customer = await prisma.customer.findUnique({
      where: { userId: user.id },
    });
    profileDefaults = {
      email: user.email ?? "",
      firstName: customer?.firstName ?? "",
      lastName: customer?.lastName ?? "",
      phone: customer?.phone ?? "",
      dob: customer?.dob ? customer.dob.toISOString().slice(0, 10) : "",
      licenceNumber: customer?.licenceNumber ?? "",
      licenceCountry: customer?.licenceCountry ?? "NZ",
      licenceClass: customer?.licenceClass ?? "Full",
      licenceExpiry: customer?.licenceExpiry ? customer.licenceExpiry.toISOString().slice(0, 10) : "",
      address1: customer?.address1 ?? "",
      address2: customer?.address2 ?? "",
      city: customer?.city ?? "",
      postcode: customer?.postcode ?? "",
      country: customer?.country ?? "NZ",
    };
  }

  const tier = booking.insuranceTierId
    ? await prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId } })
    : null;

  const _pricing = await getBookingPricingForDisplay(id);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={4} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">
            <Link href={`/booking/${booking.id}/insurance`} className="text-stone hover:text-ink">{"<-"} Cover</Link>
            <span className="ml-3">STEP 4 OF 7</span>
          </p>
          <h1 className="mt-2 text-3xl text-ink">Driver details</h1>
          <p className="mt-3 max-w-xl text-stone">Must be the licence of the person picking up the vehicle.</p>

          {!user && (
            <div className="mt-6 rounded-sm border border-fog bg-bone p-4">
              <p className="text-sm font-medium text-ink">Have an account?</p>
              <p className="mt-1 text-xs leading-relaxed text-stone">
                Sign in to keep all your bookings in one place and updates on future discounts.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/login?next=/booking/${booking.id}/details`}
                  className="rounded-sm border border-ink px-4 py-2 text-xs font-medium text-ink hover:bg-ink hover:text-bone"
                >
                  Sign in
                </Link>
                <Link
                  href={`/signup?next=/booking/${booking.id}/details`}
                  className="rounded-sm border border-fog px-4 py-2 text-xs font-medium text-stone hover:border-stone hover:text-ink"
                >
                  Create account
                </Link>
              </div>
            </div>
          )}

          {user && profileDefaults && (
            <div className="mt-6 rounded-sm border border-bush/40 bg-bush/5 p-3">
              <p className="text-xs text-ink">
                <strong>Signed in as {user.email}.</strong> We&apos;ve pre-filled what we have from your profile. Review and complete anything missing.
              </p>
            </div>
          )}

          <div className="mt-8">
            <DriverForm
              bookingId={booking.id}
              smsAvailable={isSmsAvailable()}
              profileDefaults={profileDefaults}
              initial={{
                driver: (booking.driverJson ?? {}) as Record<string, string>,
                driver2: (booking.driver2Json ?? null) as Record<string, string> | null,
                smsOptIn: booking.smsOptIn,
              }}
            />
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

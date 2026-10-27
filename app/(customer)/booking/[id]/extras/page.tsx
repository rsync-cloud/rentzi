import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBookingPricingForDisplay } from "@/lib/booking-pricing";
import { requireBookingAccess } from "@/lib/booking-access";
import { ProgressBar } from "@/components/booking/progress-bar";
import { SummarySidebar } from "@/components/booking/summary-sidebar";
import { ExtrasForm } from "@/components/booking/extras-form";

export default async function BookingStep2({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireBookingAccess(id);
  if (!access) redirect("/booking/expired");

  const [booking, extras] = await Promise.all([
    prisma.booking.findUnique({
      where: { id },
      include: {
        vehicle: { include: { category: true } },
        pickupLocation: true,
        returnLocation: true,
        items: true,
      },
    }),
    prisma.extra.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!booking || !booking.vehicle) notFound();

  const tier = booking.insuranceTierId
    ? await prisma.insuranceTier.findUnique({ where: { id: booking.insuranceTierId } })
    : null;

  const _pricing = await getBookingPricingForDisplay(id);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <ProgressBar current={2} />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">
            <Link href={`/booking/${booking.id}`} className="text-stone hover:text-ink">← Review</Link>
            <span className="ml-3">STEP 2 OF 7</span>
          </p>
          <h1 className="mt-2 text-3xl text-ink">Add extras</h1>
          <p className="mt-3 max-w-xl text-stone">Optional add-ons. Skip this step if you don't need any.</p>
          <div className="mt-8">
            <ExtrasForm
              bookingId={booking.id}
              extras={extras}
              initial={booking.items.map((i) => ({ extraId: i.extraId, quantity: i.quantity }))}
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

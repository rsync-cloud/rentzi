import Link from "next/link";
import { InquiryForm } from "@/components/customer/inquiry-form";
import { prisma } from "@/lib/prisma";
import { getBusinessInfoCached } from "@/lib/settings";

export const metadata = { title: "Make an inquiry" };

export default async function InquirePage({
  searchParams,
}: {
  searchParams: Promise<{
    need?: string;
    vehicle?: string;
    pickupDate?: string;
    returnDate?: string;
    location?: string;
    source?: string;
  }>;
}) {
  const sp = await searchParams;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultPickup = sp.pickupDate ?? tomorrow.toISOString().slice(0, 10);
  const dayAfter = new Date();
  dayAfter.setDate(dayAfter.getDate() + 4);
  const defaultReturn = sp.returnDate ?? dayAfter.toISOString().slice(0, 10);

  // If a specific vehicle is referenced (from search "ask about similar"),
  // pre-fill the message with context so staff know exactly what to respond to.
  const defaultMessage = sp.vehicle
    ? `I saw that the ${sp.vehicle} is booked on my dates. Can you suggest an alternative vehicle, or let me know if it becomes available?`
    : "";

  const [business, locations] = await Promise.all([
    getBusinessInfoCached(),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-5 md:col-start-2">
          <p className="eyebrow">INQUIRY</p>
          <h1 className="mt-3 text-ink">
            Can&rsquo;t see what you need?
          </h1>
          <p className="mt-4 text-lg text-stone">
            People movers, utes, EVs, long-term - we source on request.
            Leave your number and we&rsquo;ll call you back within a few hours
            with options from our fleet or sourcing partners.
          </p>

          <div className="mt-8 space-y-4 text-sm">
            {locations.length > 0 && (
              <div>
                <p className="eyebrow text-stone">CALL US</p>
                {locations.map((loc) =>
                  loc.phone ? (
                    <p key={loc.id} className="mt-1 text-ink">
                      {loc.name} -{" "}
                      <a
                        href={`tel:${loc.phone.replace(/\s/g, "")}`}
                        className="text-rust hover:underline"
                      >
                        {loc.phone}
                      </a>
                    </p>
                  ) : null,
                )}
              </div>
            )}
            {business.email && (
              <div>
                <p className="eyebrow text-stone">EMAIL</p>
                <p className="mt-1 text-ink">
                  <a
                    href={`mailto:${business.email}`}
                    className="text-rust hover:underline"
                  >
                    {business.email}
                  </a>
                </p>
              </div>
            )}
          </div>

          <p className="mt-8 text-xs text-stone">
            Prefer a live price for our fixed fleet?{" "}
            <Link href="/fleet" className="text-rust hover:underline">Browse the fleet</Link>{" "}
            or{" "}
            <Link href="/quote" className="text-rust hover:underline">get an instant quote</Link>.
          </p>
        </div>

        <div className="md:col-span-5">
          <div className="rounded-sm border border-fog bg-white p-6">
            <InquiryForm
              defaults={{
                pickupDate: defaultPickup,
                returnDate: defaultReturn,
                vehicleNeed: sp.need ?? "",
                message: defaultMessage,
                defaultLocation: sp.location ?? "",
                source: sp.source ?? "",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

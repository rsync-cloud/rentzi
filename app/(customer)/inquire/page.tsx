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

  const defaultMessage = sp.vehicle
    ? `I saw ${sp.vehicle} for my dates. Can you share availability or suggest a similar option?`
    : "";

  const [business, locations] = await Promise.all([
    getBusinessInfoCached(),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <p className="eyebrow">BESPOKE INQUIRY</p>
          <h1 className="mt-3 text-ink">Can&rsquo;t see what you need?</h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-stone sm:text-lg">
            People movers, utes, EVs, or extended rentals - tell us what you
            need and our team will follow up promptly with options.
          </p>

          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {locations.some((l) => l.phone) && (
              <div className="rounded-2xl border border-fog bg-white p-4 shadow-2xs">
                <p className="eyebrow text-stone">CALL OUR DESKS</p>
                <div className="mt-2 space-y-1.5 text-xs">
                  {locations.map((loc) =>
                    loc.phone ? (
                      <p key={loc.id} className="flex items-center justify-between gap-2 text-ink">
                        <span className="font-medium">{loc.name}</span>
                        <a
                          href={`tel:${loc.phone.replace(/\s+/g, "")}`}
                          className="price-mono font-semibold text-rust hover:underline"
                        >
                          {loc.phone}
                        </a>
                      </p>
                    ) : null,
                  )}
                </div>
              </div>
            )}

            {business.email && (
              <div className="rounded-2xl border border-fog bg-white p-4 shadow-2xs">
                <p className="eyebrow text-stone">DIRECT EMAIL</p>
                <p className="mt-2 text-xs font-semibold text-ink">
                  <a
                    href={`mailto:${business.email}`}
                    className="text-rust hover:underline"
                  >
                    {business.email}
                  </a>
                </p>
                <p className="mt-1 text-[11px] text-stone">
                  Auckland &amp; Hamilton dispatch
                </p>
              </div>
            )}
          </div>

          <p className="mt-7 text-xs text-stone">
            Ready to book from our active fleet?{" "}
            <Link href="/fleet" className="font-semibold text-rust hover:underline">
              Browse the fleet
            </Link>{" "}
            or{" "}
            <Link href="/quote" className="font-semibold text-rust hover:underline">
              get an instant quote
            </Link>
            .
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-fog bg-white p-6 shadow-md sm:p-7">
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

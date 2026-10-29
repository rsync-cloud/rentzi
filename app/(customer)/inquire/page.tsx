import Link from "next/link";
import { InquiryForm } from "@/components/customer/inquiry-form";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Make an inquiry" };

export default async function InquirePage({
  searchParams,
}: {
  searchParams: Promise<{ need?: string }>;
}) {
  const sp = await searchParams;

  // Defaults from query if present
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultPickup = tomorrow.toISOString().slice(0, 10);
  const dayAfter = new Date();
  dayAfter.setDate(dayAfter.getDate() + 4);
  const defaultReturn = dayAfter.toISOString().slice(0, 10);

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
            Leave your number and we&rsquo;ll call you back within one business
            hour with options from our fleet or sourcing partners.
          </p>

          <div className="mt-8 space-y-4 text-sm">
            <div>
              <p className="eyebrow text-stone">CALL US</p>
              <p className="mt-1 text-ink">Auckland - <a href="tel:095550100" className="text-rust hover:underline">09 555 0100</a></p>
              <p className="text-ink">Hamilton - <a href="tel:075550200" className="text-rust hover:underline">07 555 0200</a></p>
            </div>
            <div>
              <p className="eyebrow text-stone">EMAIL</p>
              <p className="mt-1 text-ink">
                <a href="mailto:hello@ferndrive.co.nz" className="text-rust hover:underline">hello@ferndrive.co.nz</a>
              </p>
            </div>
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
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

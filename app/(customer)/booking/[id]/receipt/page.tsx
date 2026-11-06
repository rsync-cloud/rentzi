import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { formatNZD, formatGstRate } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { ReceiptPrintButton } from "@/components/booking/receipt-print-button";
import { getBusinessInfoCached } from "@/lib/settings";

export const metadata = { title: "Receipt" };

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  let access = await requireBookingAccess(id);
  if (!access && sp.token) {
    const b = await prisma.booking.findFirst({
      where: { id, accessToken: sp.token },
    });
    if (b && (!b.accessTokenExpiresAt || b.accessTokenExpiresAt > new Date())) {
      access = b;
    }
  }
  if (!access) redirect("/booking/expired");
  if (
    access.status !== "Confirmed" &&
    access.status !== "Hired" &&
    access.status !== "Returned" &&
    access.status !== "Closed"
  ) {
    redirect(`/booking/${id}/confirmation`);
  }

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      payments: true,
    },
  });
  if (!booking || !booking.vehicle) notFound();

  const business = await getBusinessInfoCached();

  const driver = (booking.driverJson ?? {}) as Record<string, string>;
  const days = Math.max(
    1,
    Math.ceil(
      (booking.returnDate.getTime() - booking.pickupDate.getTime()) / 86_400_000,
    ),
  );

  // Derive the effective GST rate used when this booking was created.
  // gst = total * r / (1 + r) => r = gst / (total - gst).
  // This stays accurate even if the admin changes the rate later.
  const effectiveGstRate =
    booking.gstAmount > 0 && booking.totalAmount > booking.gstAmount
      ? booking.gstAmount / (booking.totalAmount - booking.gstAmount)
      : null;

  const lines: { label: string; amount: number; isDiscount?: boolean }[] = [
    { label: `Base rate x ${days} day${days === 1 ? "" : "s"}`, amount: booking.baseAmount },
  ];
  if (booking.appliedDiscountAmount > 0 && booking.appliedDiscountLabel) {
    lines.push({
      label: booking.appliedDiscountLabel,
      amount: -booking.appliedDiscountAmount,
      isDiscount: true,
    });
  }
  if (booking.extrasAmount > 0) {
    lines.push({ label: "Extras (incl. additional driver if selected)", amount: booking.extrasAmount });
  }
  if (booking.insuranceAmount > 0) {
    lines.push({ label: "Insurance cover", amount: booking.insuranceAmount });
  }
  if (booking.oneWayFee > 0) {
    lines.push({ label: "One-way fee", amount: booking.oneWayFee });
  }
  if (booking.outOfHoursFee > 0) {
    lines.push({ label: "Out-of-hours fee", amount: booking.outOfHoursFee });
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 print:hidden">
        <ReceiptPrintButton />
        <p className="mt-2 text-xs text-stone">
          Tip: choose "Save as PDF" from the print dialog to download.
        </p>
      </div>

      <article className="rounded-sm border border-fog bg-white p-8 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start justify-between border-b border-fog pb-6">
          <div>
            <h1 className="font-display text-2xl text-ink">
              {business.name || "FernDrive"}
            </h1>
            <p className="mt-1 text-xs text-stone">New Zealand car rental</p>
            {business.gstNumber && (
              <p className="mt-1 text-xs text-stone">GST No. {business.gstNumber}</p>
            )}
          </div>
          <div className="text-right">
            <p className="eyebrow text-rust">RECEIPT</p>
            <p className="mt-1 price-mono text-sm text-ink">{booking.reference}</p>
            <p className="mt-1 text-xs text-stone">Issued {fmtNZ(new Date())}</p>
          </div>
        </header>

        <section className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="eyebrow">CUSTOMER</p>
            <p className="mt-1 text-sm font-medium text-ink">{booking.guestName ?? "-"}</p>
            {driver.email && <p className="text-xs text-stone">{driver.email}</p>}
            {booking.guestPhone && <p className="text-xs text-stone">{booking.guestPhone}</p>}
            {driver.licenceNumber && (
              <p className="mt-1 text-xs text-stone">Licence: {driver.licenceNumber}</p>
            )}
          </div>
          <div>
            <p className="eyebrow">VEHICLE</p>
            <p className="mt-1 text-sm font-medium text-ink">
              {booking.vehicle.make} {booking.vehicle.model}
            </p>
            <p className="text-xs text-stone">
              {booking.vehicle.rego} - {booking.vehicle.category.name}
            </p>
          </div>
        </section>

        <section className="mt-6 grid gap-6 border-t border-fog pt-6 sm:grid-cols-2">
          <div>
            <p className="eyebrow">PICKUP</p>
            <p className="mt-1 text-sm text-ink">
              {fmtNZ(booking.pickupDate)} at {fmtNZTime(booking.pickupDate)}
            </p>
            <p className="text-xs text-stone">
              {booking.pickupLocation.name} - {booking.pickupLocation.address ?? ""}
            </p>
          </div>
          <div>
            <p className="eyebrow">RETURN</p>
            <p className="mt-1 text-sm text-ink">
              {fmtNZ(booking.returnDate)} at {fmtNZTime(booking.returnDate)}
            </p>
            <p className="text-xs text-stone">
              {booking.returnLocation.name} - {booking.returnLocation.address ?? ""}
            </p>
          </div>
        </section>

        <section className="mt-6 border-t border-fog pt-6">
          <p className="eyebrow mb-3">CHARGES</p>
          <table className="w-full text-sm">
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="py-1 text-stone">{l.label}</td>
                  <td className={`py-1 text-right price-mono ${l.isDiscount ? "text-success" : "text-ink"}`}>
                    {l.amount < 0 ? "-" : ""}
                    {formatNZD(Math.abs(l.amount))}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-fog">
                <td className="pt-3 text-ink font-medium">Total</td>
                <td className="pt-3 text-right price-mono text-ink font-medium">
                  {formatNZD(booking.totalAmount)}
                </td>
              </tr>
              <tr>
                <td className="text-xs text-stone">
                  GST included
                  {effectiveGstRate !== null ? ` (${formatGstRate(effectiveGstRate)})` : ""}
                </td>
                <td className="text-right price-mono text-xs text-stone">
                  {formatNZD(booking.gstAmount)}
                </td>
              </tr>
              {booking.paymentStatus === "deposit_paid" ? (
                <>
                  <tr>
                    <td className="text-xs text-stone">Deposit paid</td>
                    <td className="text-right price-mono text-xs text-stone">
                      {formatNZD(booking.paidAmount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-xs font-medium text-warning">Balance due at pickup</td>
                    <td className="text-right price-mono text-xs font-medium text-warning">
                      {formatNZD(booking.totalAmount - booking.paidAmount)}
                    </td>
                  </tr>
                </>
              ) : (
                <tr>
                  <td className="text-xs text-stone">Paid</td>
                  <td className="text-right price-mono text-xs text-stone">
                    {formatNZD(booking.paidAmount)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <footer className="mt-8 border-t border-fog pt-6 text-[11px] leading-relaxed text-stone">
          <p>
            All prices in NZD, GST inclusive. This receipt confirms payment received;
            it is not a tax invoice for GST-claim purposes unless accompanied by a
            valid tax invoice issued separately.
          </p>
          <p className="mt-2">
            Rental terms and cancellation policy apply. Full terms at{" "}
            {process.env.NEXT_PUBLIC_APP_URL ?? "ferndrive.co.nz"}/terms.
          </p>
          {business.email && (
            <p className="mt-2">
              {business.name || "FernDrive"} - {business.email}
              {business.phone ? ` - ${business.phone}` : ""}
            </p>
          )}
        </footer>
      </article>
    </div>
  );
}

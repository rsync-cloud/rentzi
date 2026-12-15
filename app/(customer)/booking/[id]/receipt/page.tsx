export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookingAccess } from "@/lib/booking-access";
import { formatNZD, formatGstRate } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";
import { ReceiptPrintButton } from "@/components/booking/receipt-print-button";
import { getBusinessInfoCached } from "@/lib/settings";
import { FernMark } from "@/components/brand/fern-mark";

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
      category: true,
      pickupLocation: true,
      returnLocation: true,
      payments: true,
    },
  });
  if (!booking) notFound();

  const effectiveCategory = booking.category ?? booking.vehicle?.category ?? null;
  const business = await getBusinessInfoCached();

  const driver = (booking.driverJson ?? {}) as Record<string, string>;
  const days = Math.max(
    1,
    Math.ceil(
      (booking.returnDate.getTime() - booking.pickupDate.getTime()) / 86_400_000,
    ),
  );

  const effectiveGstRate =
    booking.gstAmount > 0 && booking.totalAmount > booking.gstAmount
      ? booking.gstAmount / (booking.totalAmount - booking.gstAmount)
      : null;

  const lines: { label: string; amount: number; isDiscount?: boolean }[] = [
    {
      label: `Base rate x ${days} ${days === 1 ? "day" : "days"}`,
      amount: booking.baseAmount,
    },
  ];
  if (booking.appliedDiscountAmount > 0 && booking.appliedDiscountLabel) {
    lines.push({
      label: booking.appliedDiscountLabel,
      amount: -booking.appliedDiscountAmount,
      isDiscount: true,
    });
  }
  if (booking.extrasAmount > 0) {
    lines.push({
      label: "Optional extras (incl. additional driver if selected)",
      amount: booking.extrasAmount,
    });
  }
  if (booking.insuranceAmount > 0) {
    lines.push({ label: "Insurance cover", amount: booking.insuranceAmount });
  }
  if (booking.oneWayFee > 0) {
    lines.push({
      label: "Different Return Location fee",
      amount: booking.oneWayFee,
    });
  }
  if (booking.outOfHoursFee > 0) {
    lines.push({ label: "Out-of-hours fee", amount: booking.outOfHoursFee });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`/api/bookings/${booking.id}/pdf${sp.token ? `?token=${encodeURIComponent(sp.token)}` : ""}`}
            className="inline-flex h-10 items-center justify-center rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap bg-bush text-bone hover:bg-bush/90"
          >
            Download Official PDF
          </a>
          <ReceiptPrintButton />
          <Link
            href={`/booking/${booking.id}/confirmation`}
            className="inline-flex h-10 items-center justify-center rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap border border-fog bg-white text-ink hover:border-stone"
          >
            &larr; Back to confirmation
          </Link>
        </div>
        <p className="text-xs text-stone">
          Choose &ldquo;Save as PDF&rdquo; in the print dialog to download.
        </p>
      </div>

      <article className="overflow-hidden rounded-2xl border border-fog bg-white shadow-md print:rounded-none print:border-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-fog bg-bone/50 px-6 py-6 sm:px-8 print:bg-white">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bush text-bone print:border print:border-fog">
              <FernMark className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold text-ink">
                {business.name || "Rentzi Limited NZ"}
              </h1>
              <p className="mt-0.5 text-xs text-stone">New Zealand vehicle rental</p>
              {business.gstNumber && (
                <p className="price-mono mt-1 text-[11px] font-medium text-stone">
                  GST No. {business.gstNumber}
                </p>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-block rounded-full bg-rust/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rust">
              Payment Receipt
            </span>
            <p className="price-mono mt-2 text-sm font-semibold text-ink">
              {booking.reference}
            </p>
            <p className="mt-0.5 text-xs text-stone">Issued {fmtNZ(new Date())}</p>
          </div>
        </header>

        <div className="space-y-6 px-6 py-6 sm:px-8">
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-fog/80 bg-bone/35 p-4">
              <p className="eyebrow">PRIMARY DRIVER</p>
              <p className="mt-1.5 text-sm font-semibold text-ink">
                {booking.guestName ?? "-"}
              </p>
              {driver.email && (
                <p className="mt-0.5 text-xs text-stone">{driver.email}</p>
              )}
              {booking.guestPhone && (
                <p className="price-mono mt-0.5 text-xs text-stone">
                  {booking.guestPhone}
                </p>
              )}
              {driver.licenceNumber && (
                <p className="price-mono mt-1.5 text-xs font-medium text-ink">
                  Licence: {driver.licenceNumber}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-fog/80 bg-bone/35 p-4">
              <p className="eyebrow">CATEGORY & VEHICLE</p>
              <p className="mt-1.5 text-sm font-semibold text-ink">
                {booking.vehicle
                  ? `${booking.vehicle.make} ${booking.vehicle.model} ${booking.vehicle.year}`
                  : (effectiveCategory?.name ?? "Category booking")}
              </p>
              <p className="price-mono mt-1 text-xs font-medium text-stone">
                {booking.vehicle ? `Rego: ${booking.vehicle.rego} · ` : ""}
                {effectiveCategory?.name ?? "Standard"}
              </p>
            </div>
          </section>

          <section className="grid gap-4 border-t border-fog pt-6 sm:grid-cols-2">
            <div className="rounded-xl border border-fog/80 bg-bone/35 p-4">
              <p className="eyebrow">PICKUP</p>
              <p className="mt-1.5 text-sm font-semibold text-ink">
                {fmtNZ(booking.pickupDate)}{" "}
                <span className="price-mono font-normal text-stone">
                  at {booking.pickupTime}
                </span>
              </p>
              <p className="mt-1 text-xs font-medium text-bush">
                📍 {booking.pickupLocation.name}
              </p>
              {booking.pickupLocation.address && (
                <p className="mt-0.5 text-xs text-stone">
                  {booking.pickupLocation.address}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-fog/80 bg-bone/35 p-4">
              <p className="eyebrow">RETURN</p>
              <p className="mt-1.5 text-sm font-semibold text-ink">
                {fmtNZ(booking.returnDate)}{" "}
                <span className="price-mono font-normal text-stone">
                  at {booking.returnTime}
                </span>
              </p>
              <p className="mt-1 text-xs font-medium text-bush">
                📍 {booking.returnLocation.name}
              </p>
              {booking.returnLocation.address && (
                <p className="mt-0.5 text-xs text-stone">
                  {booking.returnLocation.address}
                </p>
              )}
            </div>
          </section>

          <section className="border-t border-fog pt-6">
            <p className="eyebrow mb-3">ITEMIZED CHARGES</p>
            <div className="overflow-x-auto rounded-xl border border-fog">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-fog/70">
                  {lines.map((l, i) => (
                    <tr key={i} className="bg-white">
                      <td className="px-4 py-2.5 text-stone">{l.label}</td>
                      <td
                        className={`price-mono px-4 py-2.5 text-right font-medium ${
                          l.isDiscount ? "text-success" : "text-ink"
                        }`}
                      >
                        {l.amount < 0 ? "-" : ""}
                        {formatNZD(Math.abs(l.amount))}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-bone/60 font-semibold">
                    <td className="px-4 py-3 text-ink">Total (NZD)</td>
                    <td className="price-mono px-4 py-3 text-right text-base text-ink">
                      {formatNZD(booking.totalAmount)}
                    </td>
                  </tr>
                  <tr className="bg-white">
                    <td className="px-4 py-2 text-xs text-stone">
                      GST included
                      {effectiveGstRate !== null
                        ? ` (${formatGstRate(effectiveGstRate)})`
                        : ""}
                    </td>
                    <td className="price-mono px-4 py-2 text-right text-xs text-stone">
                      {formatNZD(booking.gstAmount)}
                    </td>
                  </tr>
                  {booking.paymentStatus === "deposit_paid" ? (
                    <>
                      <tr className="bg-white">
                        <td className="px-4 py-2 text-xs text-stone">Deposit paid</td>
                        <td className="price-mono px-4 py-2 text-right text-xs font-medium text-ink">
                          {formatNZD(booking.paidAmount)}
                        </td>
                      </tr>
                      <tr className="bg-rust/5">
                        <td className="px-4 py-2.5 text-xs font-semibold text-rust-dark">
                          Balance due at pickup
                        </td>
                        <td className="price-mono px-4 py-2.5 text-right text-xs font-semibold text-rust-dark">
                          {formatNZD(booking.totalAmount - booking.paidAmount)}
                        </td>
                      </tr>
                    </>
                  ) : (
                    <tr className="bg-bush/5">
                      <td className="px-4 py-2.5 text-xs font-semibold text-bush">
                        Amount paid
                      </td>
                      <td className="price-mono px-4 py-2.5 text-right text-xs font-semibold text-bush">
                        {formatNZD(booking.paidAmount)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <footer className="border-t border-fog pt-5 text-[11px] leading-relaxed text-stone print:break-inside-avoid">
            <p>
              All amounts in NZD, GST inclusive. This receipt confirms payment recorded
              for this reservation.
            </p>
            <p className="mt-1.5">
              Rental terms and cancellation policy apply. Details at{" "}
              {process.env.NEXT_PUBLIC_APP_URL ?? "rentzi.co.nz"}/terms.
            </p>
            {(business.email || business.phone) && (
              <p className="mt-2 font-medium text-ink">
                {business.name || "Rentzi Limited NZ"}
                {business.email ? ` · ${business.email}` : ""}
                {business.phone ? ` · ${business.phone}` : ""}
              </p>
            )}
          </footer>
        </div>
      </article>
    </div>
  );
}

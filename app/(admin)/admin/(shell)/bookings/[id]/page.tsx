import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { BookingActions } from "@/components/admin/booking-actions";
import { BookingNotesEditor } from "@/components/admin/booking-notes-editor";

export const metadata = { title: "Booking detail" };

const STATUS_STYLES: Record<string, string> = {
  Reserved: "bg-warning/10 text-warning",
  Confirmed: "bg-info/10 text-info",
  Hired: "bg-success/10 text-success",
  Returned: "bg-fog text-stone",
  Closed: "bg-fog text-stone",
  Cancelled: "bg-error/10 text-error",
};

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
      customer: true,
      payments: { orderBy: { createdAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
      items: { include: { extra: true } },
    },
  });
  if (!booking) notFound();

  const auditEntries = await prisma.auditLog.findMany({
    where: { entity: "Booking", entityId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { email: true } } },
    take: 30,
  });

  const driver = (booking.driverJson ?? {}) as Record<string, string>;
  const driver2 = (booking.driver2Json ?? {}) as Record<string, string> | null;
  const alreadyRefunded = booking.refunds.reduce((sum, r) => sum + r.amount, 0);
  const refundableAmount = booking.paidAmount - alreadyRefunded;

  const days = Math.max(1, Math.ceil((booking.returnDate.getTime() - booking.pickupDate.getTime()) / 86_400_000));

  return (
    <div className="space-y-6">
      <Link href="/admin/bookings" className="text-xs text-stone hover:text-ink">Back to all bookings</Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">BOOKING</p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
            <span className="price-mono">{booking.reference}</span>
          </h1>
          <p className="mt-1 text-sm text-stone">
            <span className={`rounded-sm px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${STATUS_STYLES[booking.status] ?? ""}`}>
              {booking.status}
            </span>
            {" "}- created {fmtNZ(booking.createdAt)}
          </p>
        </div>
        <p className="price-mono text-xl text-ink">{formatNZD(booking.totalAmount)}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Section title="CUSTOMER">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <Row
                label="Name"
                value={
                  booking.guestName ||
                  (`${booking.customer?.firstName ?? ""} ${booking.customer?.lastName ?? ""}`.trim() || "-")
                }
              />
              <Row label="Email" value={booking.guestEmail ?? "-"} />
              <Row label="Phone" value={booking.guestPhone ?? "-"} />
              {booking.customerId && (
                <Row label="Account" value={
                  <Link href={`/admin/customers/${booking.customerId}`} className="text-rust hover:underline">View customer</Link>
                } />
              )}
            </dl>
          </Section>

          <Section title="DRIVER">
            {driver.firstName ? (
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <Row label="Name" value={`${driver.firstName} ${driver.lastName}`} />
                <Row label="Email" value={driver.email ?? "-"} />
                <Row label="Phone" value={driver.phone ?? "-"} />
                <Row label="DOB" value={driver.dob ?? "-"} />
                <Row label="Licence" value={driver.licenceNumber ?? "-"} />
                <Row label="Expiry" value={driver.licenceExpiry ?? "-"} />
                <Row label="Address" value={`${driver.address1 ?? ""} ${driver.address2 ?? ""}`.trim() || "-"} />
                <Row label="City" value={driver.city ?? "-"} />
              </dl>
            ) : (
              <p className="text-sm text-stone">No driver details captured.</p>
            )}
            {driver2 && driver2.firstName && (
              <div className="mt-4 border-t border-fog pt-3">
                <p className="eyebrow mb-2">SECOND DRIVER</p>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <Row label="Name" value={`${driver2.firstName} ${driver2.lastName}`} />
                  <Row label="Phone" value={driver2.phone ?? "-"} />
                  <Row label="Licence" value={driver2.licenceNumber ?? "-"} />
                  <Row label="Expiry" value={driver2.licenceExpiry ?? "-"} />
                </dl>
              </div>
            )}
          </Section>

          <Section title="VEHICLE">
            {booking.vehicle ? (
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <Row label="Vehicle" value={`${booking.vehicle.make} ${booking.vehicle.model} (${booking.vehicle.year})`} />
                <Row label="Rego" value={<span className="price-mono">{booking.vehicle.rego}</span>} />
                <Row label="Category" value={booking.vehicle.category.name} />
                <Row label="Link" value={
                  <Link href={`/admin/vehicles/${booking.vehicle.id}`} className="text-rust hover:underline">View vehicle</Link>
                } />
              </dl>
            ) : (
              <p className="text-sm text-warning">Unallocated - no specific vehicle assigned yet.</p>
            )}
          </Section>

          <Section title="DATES">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <Row label="Pickup" value={`${fmtNZ(booking.pickupDate)} at ${fmtNZTime(booking.pickupDate)}`} />
              <Row label="Pickup location" value={booking.pickupLocation.name} />
              <Row label="Return" value={`${fmtNZ(booking.returnDate)} at ${fmtNZTime(booking.returnDate)}`} />
              <Row label="Return location" value={booking.returnLocation.name} />
              <Row label="Duration" value={`${days} day${days === 1 ? "" : "s"}`} />
              <Row label="Source" value={booking.source} />
            </dl>
          </Section>

          <Section title="PRICE BREAKDOWN">
            <div className="space-y-1 text-sm">
              <Line label={`Base rate x ${days} day${days === 1 ? "" : "s"}`} amount={booking.baseAmount} />
              {booking.appliedDiscountAmount > 0 && booking.appliedDiscountLabel && (
                <Line label={booking.appliedDiscountLabel} amount={-booking.appliedDiscountAmount} positive />
              )}
              {booking.extrasAmount > 0 && <Line label="Extras" amount={booking.extrasAmount} />}
              {booking.insuranceAmount > 0 && <Line label="Insurance" amount={booking.insuranceAmount} />}
              {booking.oneWayFee > 0 && <Line label="One-way fee" amount={booking.oneWayFee} />}
              {booking.outOfHoursFee > 0 && <Line label="Out-of-hours fee" amount={booking.outOfHoursFee} />}
              <div className="mt-2 flex justify-between border-t border-fog pt-2">
                <span className="font-medium text-ink">Total</span>
                <span className="price-mono font-medium text-ink">{formatNZD(booking.totalAmount)}</span>
              </div>
              <p className="text-xs text-stone">GST included - {formatNZD(booking.gstAmount)}</p>
              <p className="text-xs text-stone">
                Paid {formatNZD(booking.paidAmount)}{alreadyRefunded > 0 ? ` - refunded ${formatNZD(alreadyRefunded)}` : ""}
              </p>
            </div>
          </Section>

          {booking.items.length > 0 && (
            <Section title="EXTRAS">
              <ul className="space-y-1 text-sm">
                {booking.items.map((i) => (
                  <li key={i.id} className="flex justify-between">
                    <span className="text-stone">{i.extra.name} x {i.quantity}</span>
                    <span className="price-mono text-ink">{formatNZD(i.totalPrice)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="PAYMENTS">
            {booking.payments.length === 0 ? (
              <p className="text-sm text-stone">No payments recorded.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {booking.payments.map((p) => (
                  <li key={p.id} className="flex justify-between border-b border-fog/60 pb-2">
                    <div>
                      <p className="text-ink">{p.method ?? "card"} - {p.status}</p>
                      <p className="text-xs text-stone">{fmtNZ(p.createdAt)} - <span className="price-mono">{p.stripeIntentId}</span></p>
                    </div>
                    <span className="price-mono text-ink">{formatNZD(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            {booking.refunds.length > 0 && (
              <div className="mt-3 border-t border-fog pt-3">
                <p className="eyebrow mb-2">REFUNDS</p>
                <ul className="space-y-1 text-sm">
                  {booking.refunds.map((r) => (
                    <li key={r.id} className="flex justify-between">
                      <div>
                        <p className="text-success">-{formatNZD(r.amount)}</p>
                        <p className="text-xs text-stone">{r.reason ?? "-"} - {fmtNZ(r.createdAt)}</p>
                      </div>
                      {r.stripeRefundId && <span className="price-mono text-[10px] text-stone">{r.stripeRefundId}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          <Section title="ACTIVITY">
            {auditEntries.length === 0 ? (
              <p className="text-sm text-stone">No activity yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {auditEntries.map((a) => (
                  <li key={a.id} className="flex justify-between border-b border-fog/60 pb-2">
                    <div>
                      <p className="price-mono text-xs text-ink">{a.action}</p>
                      <p className="text-xs text-stone">{a.user?.email ?? "system"}</p>
                    </div>
                    <span className="text-xs text-stone">
                      {new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", timeStyle: "short", dateStyle: "short" }).format(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <aside className="space-y-4">
          <BookingActions
            bookingId={booking.id}
            status={booking.status}
            paidAmount={booking.paidAmount}
            refundableAmount={refundableAmount}
            role={auth.role}
          />
          <BookingNotesEditor
            bookingId={booking.id}
            internalNotes={booking.notesInternal ?? ""}
            customerNotes={booking.notesCustomer ?? ""}
            role={auth.role}
          />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow mb-3">{title}</p>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-stone">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}

function Line({ label, amount, positive }: { label: string; amount: number; positive?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-stone">{label}</span>
      <span className={`price-mono ${positive ? "text-success" : "text-ink"}`}>
        {amount < 0 ? "-" : ""}{formatNZD(Math.abs(amount))}
      </span>
    </div>
  );
}

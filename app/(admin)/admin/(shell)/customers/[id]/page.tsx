export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { getCustomerDetail } from "@/lib/admin/customers-data";
import { formatNZD, formatDate } from "@/lib/format";
import { CustomerNotesEditor } from "@/components/admin/customer-notes-editor";
import { CustomerDetailTabs } from "@/components/admin/customer-detail-tabs";

export const metadata = { title: "Customer detail" };

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    timeStyle: "short",
    dateStyle: "short",
  }).format(date);
}

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const { id } = await params;
  const data = await getCustomerDetail(id);
  if (!data) notFound();
  const { customer, ltv, activeCount } = data;
  const canWrite = auth.role !== "read_only";

  const bookingIds = customer.bookings.map((b) => b.id);
  const activity = await prisma.auditLog.findMany({
    where: {
      OR: [
        { entity: "Customer", entityId: customer.id },
        ...(bookingIds.length > 0
          ? [{ entity: "Booking" as const, entityId: { in: bookingIds } }]
          : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { user: { select: { email: true } } },
  });

  const overviewTab = (
    <div className="space-y-6">
      <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow mb-3.5 text-stone">CONTACT &amp; LICENCE DETAILS</p>
        <dl className="grid gap-2.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Row label="Phone" value={customer.phone} />
          <Row label="Email" value={customer.user?.email ?? "-"} />
          <Row label="Date of birth" value={customer.dob ? formatDate(customer.dob) : "-"} />
          <Row label="Licence" value={customer.licenceNumber ?? "-"} />
          <Row label="Licence class" value={customer.licenceClass ?? "-"} />
          <Row
            label="Licence expiry"
            value={customer.licenceExpiry ? formatDate(customer.licenceExpiry) : "-"}
          />
          <Row
            label="Address"
            value={
              [
                customer.address1,
                customer.address2,
                customer.city,
                customer.postcode,
                customer.country,
              ]
                .filter(Boolean)
                .join(", ") || "-"
            }
          />
          <Row label="Customer since" value={formatDate(customer.createdAt)} />
        </dl>
      </section>

      <CustomerNotesEditor
        customerId={customer.id}
        initial={customer.notes ?? ""}
        canWrite={canWrite}
      />
    </div>
  );

  const bookingsTab = (
    <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <p className="eyebrow mb-3 text-stone">BOOKINGS HISTORY</p>
      {customer.bookings.length === 0 ? (
        <p className="rounded-2xl border border-fog bg-bone/50 p-4 text-sm text-stone">
          No bookings yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog text-[11px] font-semibold uppercase tracking-wider text-stone">
              <tr>
                <th className="pb-2.5 pr-3">Reference</th>
                <th className="pb-2.5 px-3">Vehicle</th>
                <th className="pb-2.5 px-3">Dates</th>
                <th className="pb-2.5 px-3">Status</th>
                <th className="pb-2.5 pl-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/60">
              {customer.bookings.map((b) => (
                <tr key={b.id} className="hover:bg-bone/40">
                  <td className="py-2.5 pr-3 price-mono text-xs font-semibold">
                    <Link
                      href={`/admin/bookings/${b.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-rust hover:underline"
                    >
                      {b.reference}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 text-xs font-medium text-ink">
                    {b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "-"}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-stone">
                    {formatDate(b.pickupDate)} to {formatDate(b.returnDate)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        b.status === "Confirmed"
                          ? "bg-sky-100 text-sky-900"
                          : b.status === "Hired"
                            ? "bg-emerald-100 text-emerald-900"
                            : b.status === "Overdue"
                              ? "bg-rose-100 text-rose-900"
                              : b.status === "Cancelled"
                                ? "bg-rose-50 text-rose-800"
                                : "bg-fog text-stone"
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="py-2.5 pl-3 text-right price-mono text-xs font-semibold text-ink">
                    {formatNZD(b.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  const reviewsTab = (
    <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <p className="eyebrow mb-3 text-stone">REVIEWS</p>
      {customer.reviews.length === 0 ? (
        <p className="rounded-2xl border border-fog bg-bone/50 p-4 text-sm text-stone">
          No reviews yet.
        </p>
      ) : (
        <ul className="space-y-3 text-sm">
          {customer.reviews.map((r) => (
            <li
              key={r.id}
              className="rounded-2xl border border-fog/70 bg-bone/40 p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-medium text-ink">{r.title ?? "(no title)"}</p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    r.status === "Approved"
                      ? "bg-emerald-100 text-emerald-900"
                      : r.status === "Rejected"
                        ? "bg-rose-100 text-rose-900"
                        : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {r.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-stone">
                {r.rating} star{r.rating === 1 ? "" : "s"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const activityTab = (
    <section className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
      <p className="eyebrow mb-3 text-stone">AUDIT ACTIVITY</p>
      {activity.length === 0 ? (
        <p className="rounded-2xl border border-fog bg-bone/50 p-4 text-sm text-stone">
          No activity recorded for this customer.
        </p>
      ) : (
        <ul className="space-y-2.5 text-sm">
          {activity.map((a) => (
            <li
              key={a.id}
              className="rounded-2xl border border-fog/70 bg-bone/40 p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="price-mono text-xs font-semibold text-ink">{a.action}</p>
                <span className="text-xs text-stone">{formatDateTime(a.createdAt)}</span>
              </div>
              <p className="mt-0.5 text-xs text-stone">
                {a.user?.email ?? "system"} - {a.entity}
                {a.entityId && ` #${a.entityId.slice(0, 8)}`}
                {a.entity === "Booking" && a.entityId && (
                  <Link
                    href={`/admin/bookings/${a.entityId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 font-semibold text-rust hover:underline"
                  >
                    Open booking &rarr;
                  </Link>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <Link
        href="/admin/customers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition-colors hover:text-ink"
      >
        &larr; Back to customers
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">CUSTOMER PROFILE</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            {customer.firstName} {customer.lastName}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-stone">
            <span>{customer.user?.email ? customer.user.email : "Guest - no account"}</span>
            {customer.userId && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-900">
                Has account
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Lifetime value" value={formatNZD(ltv)} />
        <Kpi label="Bookings" value={String(activeCount)} />
        <Kpi label="Reviews" value={String(customer.reviews.length)} />
      </div>

      <CustomerDetailTabs
        overview={overviewTab}
        bookings={bookingsTab}
        reviews={reviewsTab}
        activity={activityTab}
        counts={{
          overview: 0,
          bookings: customer.bookings.length,
          reviews: customer.reviews.length,
          activity: activity.length,
        }}
      />
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-fog bg-white p-4 shadow-xs sm:p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-stone">{label}</p>
      <p className="price-mono mt-1.5 text-2xl font-bold text-ink">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-fog/70 bg-bone/40 px-3.5 py-2.5">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone">{label}</dt>
      <dd className="mt-0.5 font-medium text-ink">{value}</dd>
    </div>
  );
}

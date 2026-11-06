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

  // Activity = audit entries touching this customer OR any of their bookings.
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
      <section className="rounded-sm border border-fog bg-white p-5">
        <p className="eyebrow mb-3">CONTACT</p>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <Row label="Phone" value={customer.phone} />
          <Row label="Email" value={customer.user?.email ?? "-"} />
          <Row label="Date of birth" value={customer.dob ? formatDate(customer.dob) : "-"} />
          <Row label="Licence" value={customer.licenceNumber ?? "-"} />
          <Row label="Licence class" value={customer.licenceClass ?? "-"} />
          <Row label="Licence expiry" value={customer.licenceExpiry ? formatDate(customer.licenceExpiry) : "-"} />
          <Row
            label="Address"
            value={
              [customer.address1, customer.address2, customer.city, customer.postcode, customer.country]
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
    <section className="rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow mb-3">BOOKINGS</p>
      {customer.bookings.length === 0 ? (
        <p className="text-sm text-stone">No bookings yet.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-stone">
            <tr>
              <th className="pb-2">Reference</th>
              <th className="pb-2">Vehicle</th>
              <th className="pb-2">Dates</th>
              <th className="pb-2">Status</th>
              <th className="pb-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {customer.bookings.map((b) => (
              <tr key={b.id} className="border-t border-fog/60">
                <td className="py-1.5 price-mono text-xs">
                  <Link href={`/admin/bookings/${b.id}`} className="text-rust hover:underline">
                    {b.reference}
                  </Link>
                </td>
                <td className="py-1.5 text-ink">{b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : "-"}</td>
                <td className="py-1.5 text-xs text-stone">
                  {formatDate(b.pickupDate)} to {formatDate(b.returnDate)}
                </td>
                <td className="py-1.5 text-xs text-stone">{b.status}</td>
                <td className="py-1.5 text-right price-mono text-xs">{formatNZD(b.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );

  const reviewsTab = (
    <section className="rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow mb-3">REVIEWS</p>
      {customer.reviews.length === 0 ? (
        <p className="text-sm text-stone">No reviews yet.</p>
      ) : (
        <ul className="space-y-3 text-sm">
          {customer.reviews.map((r) => (
            <li key={r.id} className="border-b border-fog/60 pb-3 last:border-b-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-ink">{r.title ?? "(no title)"}</p>
                <span
                  className={`rounded-sm px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${
                    r.status === "Approved"
                      ? "bg-success/10 text-success"
                      : r.status === "Rejected"
                        ? "bg-error/10 text-error"
                        : "bg-warning/10 text-warning"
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
    <section className="rounded-sm border border-fog bg-white p-5">
      <p className="eyebrow mb-3">ACTIVITY</p>
      {activity.length === 0 ? (
        <p className="text-sm text-stone">No activity recorded for this customer.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {activity.map((a) => (
            <li key={a.id} className="border-b border-fog/60 pb-2 last:border-b-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <p className="price-mono text-xs text-ink">{a.action}</p>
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
                    className="ml-2 text-rust hover:underline"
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
      <Link href="/admin/customers" className="text-xs text-stone hover:text-ink">
        Back to customers
      </Link>

      <header>
        <p className="eyebrow">CUSTOMER</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">
          {customer.firstName} {customer.lastName}
        </h1>
        <p className="mt-1 text-sm text-stone">
          {customer.user?.email ? customer.user.email : "Guest - no account"}
          {customer.userId && (
            <span className="ml-2 rounded-sm bg-success/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-success">
              Has account
            </span>
          )}
        </p>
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
    <div className="rounded-sm border border-fog bg-white p-4">
      <p className="text-xs font-medium text-stone">{label}</p>
      <p className="price-mono mt-2 text-xl text-ink">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-stone">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}

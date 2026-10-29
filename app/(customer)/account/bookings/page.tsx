import Link from "next/link";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";

export const metadata = { title: "My bookings" };

type Tab = "upcoming" | "active" | "past" | "cancelled";

const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "active", label: "Active" },
  { id: "past", label: "Past" },
  { id: "cancelled", label: "Cancelled" },
];

export default async function AccountBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  const sp = await searchParams;
  const tab = (TABS.find((t) => t.id === sp.tab)?.id ?? "upcoming") as Tab;

  if (!auth.customer) {
    return (
      <div className="space-y-4">
        <header>
          <p className="eyebrow">BOOKINGS</p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink">My bookings</h1>
        </header>
        <div className="rounded-sm border border-fog bg-white p-6 text-center">
          <p className="text-sm text-stone">No bookings yet.</p>
          <Link href="/fleet" className="mt-4 inline-block rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
            Browse the fleet
          </Link>
        </div>
      </div>
    );
  }

  const now = new Date();
  const allBookings = await prisma.booking.findMany({
    where: {
      OR: [
        { customerId: auth.customer.id },
        { guestEmail: auth.user.email },
      ],
    },
    include: { vehicle: { include: { category: true } }, pickupLocation: true, returnLocation: true },
    orderBy: { pickupDate: "desc" },
  });

  const filtered = allBookings.filter((b) => {
    if (tab === "cancelled") return b.status === "Cancelled";
    if (tab === "active") return b.status === "Hired" || (b.status === "Confirmed" && b.pickupDate <= now && b.returnDate >= now);
    if (tab === "past") return b.status === "Returned" || b.status === "Closed" || (b.returnDate < now && b.status !== "Cancelled");
    return b.status === "Reserved" || b.status === "Confirmed" ? b.pickupDate > now : false;
  });

  const counts = {
    upcoming: allBookings.filter((b) => (b.status === "Reserved" || b.status === "Confirmed") && b.pickupDate > now).length,
    active: allBookings.filter((b) => b.status === "Hired" || (b.status === "Confirmed" && b.pickupDate <= now && b.returnDate >= now)).length,
    past: allBookings.filter((b) => b.status === "Returned" || b.status === "Closed" || (b.returnDate < now && b.status !== "Cancelled")).length,
    cancelled: allBookings.filter((b) => b.status === "Cancelled").length,
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">BOOKINGS</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">My bookings</h1>
      </header>

      <div className="border-b border-fog">
        <nav className="flex gap-6" aria-label="Booking tabs">
          {TABS.map((t) => (
            <Link
              key={t.id}
              href={`/account/bookings?tab=${t.id}`}
              className={`border-b-2 pb-3 text-sm transition-colors ${
                t.id === tab
                  ? "border-rust font-medium text-ink"
                  : "border-transparent text-stone hover:text-ink"
              }`}
            >
              {t.label}
              {counts[t.id] > 0 && <span className="ml-1 text-xs text-stone">({counts[t.id]})</span>}
            </Link>
          ))}
        </nav>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center">
          <p className="text-sm text-stone">
            {tab === "cancelled" ? "No cancelled bookings." : `No ${tab} bookings.`}
          </p>
          {tab !== "cancelled" && (
            <Link href="/fleet" className="mt-4 inline-block text-sm text-rust hover:underline">
              Browse the fleet →
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((b) => {
            const isActive = b.status === "Hired" || (b.status === "Confirmed" && b.pickupDate <= now && b.returnDate >= now);
            const borderClass = isActive ? "border-success/40 bg-success/5" : "border-fog bg-white";
            return (
              <li key={b.id}>
                <Link href={`/account/bookings/${b.id}`} className={`block rounded-sm border p-4 transition-colors hover:border-stone ${borderClass}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {b.vehicle?.make} {b.vehicle?.model ?? "Vehicle TBC"}
                        {isActive && <span className="ml-2 rounded-sm bg-success/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-success">Active</span>}
                        {b.status === "Reserved" && <span className="ml-2 rounded-sm bg-warning/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-warning">Unpaid</span>}
                        {b.status === "Cancelled" && <span className="ml-2 rounded-sm bg-error/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-error">Cancelled</span>}
                      </p>
                      <p className="mt-1 text-xs text-stone">
                        {fmtNZ(b.pickupDate)} → {fmtNZ(b.returnDate)}
                      </p>
                      <p className="mt-0.5 text-xs text-stone">
                        Ref <span className="price-mono">{b.reference}</span> · {b.pickupLocation.name} pickup
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="price-mono text-sm text-ink">{formatNZD(b.totalAmount)}</p>
                      <p className="mt-1 text-xs text-rust">View →</p>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export const dynamic = "force-dynamic";
import Link from "next/link";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ } from "@/lib/nz-time";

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
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
            My bookings
          </h1>
        </header>
        <div className="rounded-2xl border border-fog bg-white p-8 text-center shadow-2xs">
          <p className="text-sm text-stone">No bookings yet.</p>
          <Link
            href="/fleet"
            className="mt-4 inline-block rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white hover:bg-rust-dark"
          >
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
    include: {
      vehicle: { include: { category: true } },
      pickupLocation: true,
      returnLocation: true,
    },
    orderBy: { pickupDate: "desc" },
  });

  const filtered = allBookings.filter((b) => {
    if (tab === "cancelled") return b.status === "Cancelled";
    if (tab === "active")
      return (
        b.status === "Hired" ||
        (b.status === "Confirmed" && b.pickupDate <= now && b.returnDate >= now)
      );
    if (tab === "past")
      return (
        b.status === "Returned" ||
        b.status === "Closed" ||
        (b.returnDate < now && b.status !== "Cancelled")
      );
    return b.status === "Reserved" || b.status === "Confirmed"
      ? b.pickupDate > now
      : false;
  });

  const counts = {
    upcoming: allBookings.filter(
      (b) =>
        (b.status === "Reserved" || b.status === "Confirmed") &&
        b.pickupDate > now,
    ).length,
    active: allBookings.filter(
      (b) =>
        b.status === "Hired" ||
        (b.status === "Confirmed" && b.pickupDate <= now && b.returnDate >= now),
    ).length,
    past: allBookings.filter(
      (b) =>
        b.status === "Returned" ||
        b.status === "Closed" ||
        (b.returnDate < now && b.status !== "Cancelled"),
    ).length,
    cancelled: allBookings.filter((b) => b.status === "Cancelled").length,
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">BOOKINGS</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          My bookings
        </h1>
      </header>

      <div className="rounded-2xl border border-fog bg-white p-1.5 shadow-2xs">
        <nav className="grid grid-cols-2 gap-1 sm:grid-cols-4" aria-label="Booking tabs">
          {TABS.map((t) => {
            const selected = t.id === tab;
            return (
              <Link
                key={t.id}
                href={`/account/bookings?tab=${t.id}`}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  selected
                    ? "bg-bush text-bone shadow-2xs"
                    : "text-stone hover:bg-bone hover:text-ink"
                }`}
              >
                <span>{t.label}</span>
                {counts[t.id] > 0 && (
                  <span
                    className={`price-mono rounded-full px-1.5 py-0.5 text-[10px] ${
                      selected
                        ? "bg-bone/20 text-bone"
                        : "bg-bone text-stone"
                    }`}
                  >
                    {counts[t.id]}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-fog bg-white p-8 text-center shadow-2xs">
          <p className="text-sm text-stone">
            {tab === "cancelled" ? "No cancelled bookings." : `No ${tab} bookings.`}
          </p>
          {tab !== "cancelled" && (
            <Link
              href="/fleet"
              className="mt-4 inline-block text-sm font-semibold text-rust hover:underline"
            >
              Browse the fleet &rarr;
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((b) => {
            const isActive =
              b.status === "Hired" ||
              (b.status === "Confirmed" &&
                b.pickupDate <= now &&
                b.returnDate >= now);
            const borderClass = isActive
              ? "border-success/40 bg-success/5"
              : "border-fog bg-white";
            return (
              <li key={b.id}>
                <Link
                  href={`/account/bookings/${b.id}`}
                  className={`block rounded-2xl border p-5 shadow-2xs transition-all hover:border-stone hover:shadow-sm ${borderClass}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-ink">
                          {b.vehicle?.make} {b.vehicle?.model ?? "Vehicle TBC"}
                        </p>
                        {isActive && (
                          <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">
                            Active
                          </span>
                        )}
                        {b.status === "Reserved" && (
                          <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning">
                            Unpaid
                          </span>
                        )}
                        {b.status === "Cancelled" && (
                          <span className="rounded-full bg-error/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-error">
                            Cancelled
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-stone">
                        {fmtNZ(b.pickupDate)} &rarr; {fmtNZ(b.returnDate)}
                      </p>
                      <p className="mt-1 text-xs text-stone">
                        Ref{" "}
                        <span className="price-mono font-medium text-ink">
                          {b.reference}
                        </span>{" "}
                        &middot; {b.pickupLocation.name} pickup
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="price-mono text-base font-semibold text-ink">
                        {formatNZD(b.totalAmount)}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-rust">
                        View &rarr;
                      </p>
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

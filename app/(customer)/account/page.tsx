import Link from "next/link";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";

export const metadata = { title: "Account overview" };

export default async function AccountDashboard() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  // Find upcoming and past bookings for this customer
  const now = new Date();
  const bookings = auth.customer
    ? await prisma.booking.findMany({
        where: {
          status: { not: "Cancelled" },
          OR: [
            { customerId: auth.customer.id },
            { guestEmail: auth.user.email },
          ],
        },
        include: {
          vehicle: { include: { category: true } },
          pickupLocation: true,
        },
        orderBy: { pickupDate: "desc" },
      })
    : [];

  const upcoming = bookings
    .filter((b) => b.pickupDate > now && (b.status === "Confirmed" || b.status === "Reserved"))
    .sort((a, b) => a.pickupDate.getTime() - b.pickupDate.getTime());
  const past = bookings.filter((b) => b.returnDate < now || b.status === "Returned" || b.status === "Closed");
  const active = bookings.filter((b) => b.pickupDate <= now && b.returnDate >= now && (b.status === "Hired" || b.status === "Confirmed"));

  const greetingName =
    auth.customer?.firstName?.trim() ||
    auth.user.email.split("@")[0];

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">OVERVIEW</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          Hello, {greetingName}.
        </h1>
      </header>

      {/* Next booking */}
      {active.length > 0 && (
        <section>
          <p className="eyebrow text-success mb-2">ACTIVE RENTAL</p>
          {active.map((b) => (
            <Link
              key={b.id}
              href={`/account/bookings/${b.id}`}
              className="block rounded-sm border border-success/40 bg-success/5 p-4 hover:border-success"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-ink">
                    {b.vehicle?.make} {b.vehicle?.model}
                  </p>
                  <p className="mt-1 text-xs text-stone">
                    Return by {fmtNZ(b.returnDate)} at {fmtNZTime(b.returnDate)} - {b.returnLocationId === b.pickupLocationId ? b.pickupLocation?.name : "different location"}
                  </p>
                </div>
                <span className="price-mono text-sm text-ink">{formatNZD(b.totalAmount)}</span>
              </div>
            </Link>
          ))}
        </section>
      )}

      {upcoming.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">UPCOMING</p>
            <Link href="/account/bookings" className="text-xs text-rust hover:underline">
              See all →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {upcoming.slice(0, 3).map((b) => (
              <Link
                key={b.id}
                href={`/account/bookings/${b.id}`}
                className="block rounded-sm border border-fog bg-white p-4 hover:border-stone"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {b.vehicle?.make} {b.vehicle?.model ?? "-"}
                    </p>
                    <p className="mt-1 text-xs text-stone">
                      {fmtNZ(b.pickupDate)} · {b.reference}
                    </p>
                  </div>
                  <span className="price-mono text-sm text-ink">{formatNZD(b.totalAmount)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {bookings.length === 0 && (
        <div className="rounded-sm border border-fog bg-white p-8 text-center">
          <p className="text-ink">No bookings yet.</p>
          <p className="mt-2 text-sm text-stone">
            When you book with this email, it'll show up here automatically.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/fleet" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
              Browse the fleet
            </Link>
            <Link href="/account/welcome" className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
              Link past bookings
            </Link>
          </div>
        </div>
      )}

      {bookings.length > 0 && (
        <section className="border-t border-fog pt-6">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-stone">Total bookings</p>
              <p className="price-mono mt-1 text-lg text-ink">{bookings.length}</p>
            </div>
            <div>
              <p className="text-xs text-stone">Past rentals</p>
              <p className="price-mono mt-1 text-lg text-ink">{past.length}</p>
            </div>
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className="border-t border-fog pt-6">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">RECENT RENTALS</p>
            <Link href="/account/bookings?tab=past" className="text-xs text-rust hover:underline">
              See all &rarr;
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {past.slice(0, 2).map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-fog bg-white p-3">
                <div>
                  <p className="text-sm text-ink">
                    {b.vehicle?.make} {b.vehicle?.model}
                  </p>
                  <p className="text-xs text-stone">Returned {fmtNZ(b.returnDate)}</p>
                </div>
                <Link
                  href={`/search?pickupLocation=${encodeURIComponent(b.pickupLocation.name)}`}
                  className="text-xs font-medium text-rust hover:underline"
                >
                  Book again &rarr;
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="border-t border-fog pt-6">
        <p className="eyebrow">QUICK ACTIONS</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Link href="/fleet" className="rounded-sm border border-fog bg-white p-3 text-sm text-ink transition-colors hover:border-stone">
            Browse the fleet &rarr;
          </Link>
          <Link href="/quote" className="rounded-sm border border-fog bg-white p-3 text-sm text-ink transition-colors hover:border-stone">
            Get an instant quote &rarr;
          </Link>
          <Link href="/account/documents" className="rounded-sm border border-fog bg-white p-3 text-sm text-ink transition-colors hover:border-stone">
            Upload driver licence &rarr;
          </Link>
        </div>
      </section>
    </div>
  );
}

export const dynamic = "force-dynamic";
import Link from "next/link";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";

export const metadata = { title: "Account overview" };

export default async function AccountDashboard() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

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
  const past = bookings.filter(
    (b) => b.returnDate < now || b.status === "Returned" || b.status === "Closed",
  );
  const active = bookings.filter(
    (b) =>
      b.pickupDate <= now &&
      b.returnDate >= now &&
      (b.status === "Hired" || b.status === "Confirmed"),
  );

  const greetingName =
    auth.customer?.firstName?.trim() || auth.user.email.split("@")[0];

  return (
    <div className="space-y-8">
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
        <p className="eyebrow">OVERVIEW</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          Hello, {greetingName}.
        </h1>
        <p className="mt-2 text-sm text-stone">
          Manage your active hires, upcoming trips, and saved driver details.
        </p>

        {bookings.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-fog pt-5 sm:grid-cols-3">
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <p className="text-xs text-stone">Total bookings</p>
              <p className="price-mono mt-1 text-xl font-semibold text-ink">
                {bookings.length}
              </p>
            </div>
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <p className="text-xs text-stone">Upcoming trips</p>
              <p className="price-mono mt-1 text-xl font-semibold text-bush">
                {upcoming.length}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-fog/80 bg-bone/50 p-3.5 sm:col-span-1">
              <p className="text-xs text-stone">Completed hires</p>
              <p className="price-mono mt-1 text-xl font-semibold text-ink">
                {past.length}
              </p>
            </div>
          </div>
        )}
      </header>

      {active.length > 0 && (
        <section className="space-y-3">
          <p className="eyebrow text-success">ACTIVE RENTAL</p>
          {active.map((b) => (
            <Link
              key={b.id}
              href={`/account/bookings/${b.id}`}
              className="block rounded-2xl border border-success/40 bg-success/5 p-5 transition-colors hover:border-success"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">
                    On the road
                  </span>
                  <p className="mt-2 text-base font-semibold text-ink">
                    {b.vehicle?.make} {b.vehicle?.model}
                  </p>
                  <p className="mt-1 text-xs text-stone">
                    Return by {fmtNZ(b.returnDate)} at {fmtNZTime(b.returnDate)} -{" "}
                    {b.returnLocationId === b.pickupLocationId
                      ? b.pickupLocation?.name
                      : "different return branch"}
                  </p>
                </div>
                <span className="price-mono text-base font-semibold text-ink">
                  {formatNZD(b.totalAmount)}
                </span>
              </div>
            </Link>
          ))}
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">UPCOMING</p>
            <Link
              href="/account/bookings"
              className="text-xs font-semibold text-rust hover:underline"
            >
              See all &rarr;
            </Link>
          </div>
          <div className="space-y-2.5">
            {upcoming.slice(0, 3).map((b) => (
              <Link
                key={b.id}
                href={`/account/bookings/${b.id}`}
                className="group block rounded-2xl border border-fog bg-white p-5 shadow-2xs transition-all hover:border-stone hover:text-white hover:shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-ink group-hover:text-white">
                      {b.vehicle?.make} {b.vehicle?.model ?? "-"}
                    </p>
                    <p className="mt-1 text-xs text-stone group-hover:text-white">
                      {fmtNZ(b.pickupDate)} &middot; Ref{" "}
                      <span className="price-mono font-medium text-ink group-hover:text-white">
                        {b.reference}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="price-mono text-base font-semibold text-ink group-hover:text-white">
                      {formatNZD(b.totalAmount)}
                    </span>
                    <p className="mt-0.5 text-xs font-medium text-rust group-hover:text-white">
                      Manage &rarr;
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {bookings.length === 0 && (
        <div className="rounded-2xl border border-fog bg-white p-8 text-center shadow-2xs sm:p-10">
          <p className="text-base font-semibold text-ink">No bookings yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone">
            When you book with this email address, your reservation will appear
            here automatically.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/fleet"
              className="rounded-xl bg-rust px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark"
            >
              Browse the fleet
            </Link>
            <Link
              href="/account/welcome"
              className="rounded-xl border border-ink bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-bone"
            >
              Link past bookings
            </Link>
          </div>
        </div>
      )}

      {past.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">RECENT RENTALS</p>
            <Link
              href="/account/bookings?tab=past"
              className="text-xs font-semibold text-rust hover:underline"
            >
              See all &rarr;
            </Link>
          </div>
          <div className="space-y-2.5">
            {past.slice(0, 2).map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fog bg-white p-4 shadow-2xs"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {b.vehicle?.make} {b.vehicle?.model}
                  </p>
                  <p className="mt-0.5 text-xs text-stone">
                    Returned {fmtNZ(b.returnDate)}
                  </p>
                </div>
                <Link
                  href={`/search?pickupLocation=${encodeURIComponent(b.pickupLocation.name)}`}
                  className="rounded-xl border border-fog bg-bone/60 px-3.5 py-1.5 text-xs font-semibold text-rust transition-colors hover:border-rust"
                >
                  Book again &rarr;
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <p className="eyebrow">QUICK ACTIONS</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/fleet"
            className="rounded-2xl border border-fog bg-white p-4 text-sm font-medium text-ink shadow-2xs transition-all hover:border-stone hover:shadow-sm"
          >
            Browse the fleet &rarr;
          </Link>
          <Link
            href="/quote"
            className="rounded-2xl border border-fog bg-white p-4 text-sm font-medium text-ink shadow-2xs transition-all hover:border-stone hover:shadow-sm"
          >
            Get an instant quote &rarr;
          </Link>
          <Link
            href="/account/documents"
            className="rounded-2xl border border-fog bg-white p-4 text-sm font-medium text-ink shadow-2xs transition-all hover:border-stone hover:shadow-sm"
          >
            Upload driver licence &rarr;
          </Link>
        </div>
      </section>
    </div>
  );
}

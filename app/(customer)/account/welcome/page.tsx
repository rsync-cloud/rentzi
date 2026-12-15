export const dynamic = "force-dynamic";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { WelcomeForm } from "@/components/customer/welcome-form";

export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  // Check for unlinked guest bookings on this email
  const guestBookings = await prisma.booking.findMany({
    where: {
      guestEmail: auth.user.email,
      customerId: null,
      status: { notIn: ["Cancelled"] },
    },
    select: { reference: true },
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">WELCOME</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          You&rsquo;re all set.
        </h1>
        <p className="mt-3 max-w-xl text-sm text-stone">
          Your account is ready. You can book as a signed-in customer and your
          bookings will appear here.
        </p>
      </header>

      {guestBookings.length > 0 ? (
        <div className="rounded-sm border border-fog bg-white p-6">
          <p className="text-sm font-medium text-ink">
            We found {guestBookings.length} booking{guestBookings.length === 1 ? "" : "s"} made with {auth.user.email}.
          </p>
          <p className="mt-2 text-xs text-stone">
            References: {guestBookings.map((b) => b.reference).join(", ")}
          </p>
          <p className="mt-3 text-sm text-stone">
            Attach them to your account so you can manage and re-book them easily.
          </p>
          <div className="mt-6">
            <WelcomeForm bookingCount={guestBookings.length} />
          </div>
        </div>
      ) : (
        <div className="rounded-sm border border-fog bg-white p-6">
          <p className="text-sm text-stone">
            No existing bookings found for this email. Everything you book from
            now on will appear in your account.
          </p>
          <div className="mt-6 flex gap-3">
            <a href="/fleet" className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark">
              Browse the fleet
            </a>
            <a href="/account" className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
              Go to dashboard
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

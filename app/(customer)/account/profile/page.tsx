export const dynamic = "force-dynamic";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { ProfileForm } from "@/components/customer/profile-form";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  const customer = auth.customer
    ? await prisma.customer.findUnique({ where: { id: auth.customer.id } })
    : null;

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
        <p className="eyebrow">PROFILE</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          Your details
        </h1>
        <p className="mt-2 text-sm text-stone">
          We pre-fill these on every booking - keep them accurate for faster
          checkout.
        </p>
      </header>

      <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
        <ProfileForm
          email={auth.user.email}
          initial={{
            firstName: customer?.firstName ?? "",
            lastName: customer?.lastName ?? "",
            phone: customer?.phone ?? "",
            dob: customer?.dob?.toISOString().slice(0, 10) ?? "",
            licenceNumber: customer?.licenceNumber ?? "",
            licenceCountry: customer?.licenceCountry ?? "NZ",
            licenceClass: customer?.licenceClass ?? "Full",
            licenceExpiry: customer?.licenceExpiry?.toISOString().slice(0, 10) ?? "",
            address1: customer?.address1 ?? "",
            address2: customer?.address2 ?? "",
            city: customer?.city ?? "",
            postcode: customer?.postcode ?? "",
            country: customer?.country ?? "NZ",
          }}
        />
      </div>
    </div>
  );
}

import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth/customer";
import { AccountNav } from "@/components/customer/account-nav";
import { CustomerIdleGuard } from "@/components/customer/customer-idle-guard";

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireCustomer();
  if (!auth.ok) {
    if (auth.reason === "deleted") redirect("/login?error=account_deleted");
    redirect("/login?next=/account");
  }

  return (
    <>
      <CustomerIdleGuard />
      <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
        <div className="grid gap-8 md:grid-cols-[240px_1fr] md:items-start">
          <aside className="rounded-2xl border border-fog bg-white p-5 shadow-2xs">
            <p className="eyebrow text-bush">YOUR ACCOUNT</p>
            <p
              title={auth.user.email}
              className="mt-1.5 truncate text-sm font-medium text-ink"
            >
              {auth.user.email}
            </p>
            <div className="mt-5 border-t border-fog pt-4">
              <AccountNav />
            </div>
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </>
  );
}

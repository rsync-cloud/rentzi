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
      <div className="mx-auto max-w-[1200px] px-4 py-8 md:px-6 md:py-12">
      <div className="grid gap-8 md:grid-cols-[220px_1fr]">
        <aside>
          <p className="eyebrow mb-3">YOUR ACCOUNT</p>
          <p className="mb-6 truncate text-sm text-stone">{auth.user.email}</p>
          <AccountNav />
        </aside>
        <div>{children}</div>
      </div>
    </div>
    </>
  );
}

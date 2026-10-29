import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getCustomersList } from "@/lib/admin/customers-data";
import { formatNZD, formatDate } from "@/lib/format";

export const metadata = { title: "Customers" };

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const customers = await getCustomersList(sp.q);

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">CRM</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">Customers</h1>
        <p className="mt-1 text-sm text-stone">{customers.length} total (showing up to 200)</p>
      </header>

      <form className="rounded-sm border border-fog bg-white p-3">
        <input
          type="text"
          name="q"
          defaultValue={sp.q}
          placeholder="Search name, email, phone, licence"
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </form>

      {customers.length === 0 ? (
        <div className="rounded-sm border border-fog bg-white p-8 text-center text-sm text-stone">
          {sp.q ? `No customers matching "${sp.q}".` : "No customers yet."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-fog bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Bookings</th>
                <th className="p-3 text-right">Lifetime value</th>
                <th className="p-3">Last booking</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-t border-fog hover:bg-bone/40">
                  <td className="p-3 text-ink">{c.name || "-"}</td>
                  <td className="p-3 text-xs text-stone">{c.email ?? <span className="text-stone/60">guest - no account</span>}</td>
                  <td className="p-3 text-xs text-stone">{c.phone}</td>
                  <td className="p-3 text-xs text-stone">{c.bookingsCount}</td>
                  <td className="p-3 text-right price-mono text-xs">{formatNZD(c.lifetimeValue)}</td>
                  <td className="p-3 text-xs text-stone">{c.lastBookingAt ? formatDate(c.lastBookingAt) : "-"}</td>
                  <td className="p-3 text-right">
                    <Link href={`/admin/customers/${c.id}`} className="text-xs font-medium text-rust hover:underline">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Staff · Admin" };

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
  read_only: "Read-only",
};

export default async function StaffPage() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const staffProfiles = await prisma.staffProfile.findMany({
    include: {
      user: { select: { id: true, email: true, role: true, createdAt: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">TEAM</p>
          <h1 className="mt-2 text-3xl text-ink">Staff</h1>
          <p className="mt-2 text-sm text-stone">
            {staffProfiles.length} staff ·{" "}
            {staffProfiles.filter((s) => s.active).length} active
          </p>
        </div>
        {auth.role === "super_admin" && (
          <Link href="/admin/staff/invite" className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark">
            + Invite staff
          </Link>
        )}
      </header>

      <div className="overflow-hidden rounded-sm border border-fog bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Since</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {staffProfiles.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-sm text-stone">No staff yet.</td></tr>
            )}
            {staffProfiles.map((s) => (
              <tr key={s.id} className="border-t border-fog">
                <td className="p-3 text-ink">{s.firstName} {s.lastName}</td>
                <td className="p-3 font-mono text-xs text-stone">{s.user.email}</td>
                <td className="p-3">
                  <Badge variant={s.user.role === "super_admin" ? "error" : s.user.role === "manager" ? "warning" : "default"}>
                    {ROLE_LABEL[s.user.role] ?? s.user.role}
                  </Badge>
                </td>
                <td className="p-3">
                  <Badge variant={s.active ? "success" : "default"}>
                    {s.active ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className="p-3 text-xs text-stone">{formatDate(s.createdAt)}</td>
                <td className="p-3 text-right">
                  <Link href={`/admin/staff/${s.id}`} className="text-xs font-medium text-rust hover:underline">
                    Manage
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-3 rounded-sm border border-fog bg-white p-5">
        <div>
          <p className="eyebrow">ACCESS GUIDE</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Role Permissions &amp; Feature Matrix
          </h2>
          <p className="mt-1 text-xs text-stone">
            Use this reference when assigning roles. Write actions require MFA verification (AAL2) when enrolled on the account.
          </p>
        </div>

        <div className="overflow-x-auto rounded-sm border border-fog">
          <table className="w-full text-left text-xs">
            <thead className="bg-bone uppercase tracking-wider text-stone">
              <tr>
                <th className="p-3">Portal Tab / Feature</th>
                <th className="p-3">Capability Scope</th>
                <th className="p-3">Super Admin</th>
                <th className="p-3">Manager</th>
                <th className="p-3">Staff</th>
                <th className="p-3">Read-only</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog text-ink">
              <tr>
                <td className="p-3 font-medium">Dashboard &amp; Calendar</td>
                <td className="p-3 text-stone">View ops queue, KPIs, calendar &amp; reschedule drag/modal</td>
                <td className="p-3 text-success font-medium">Full + Reschedule</td>
                <td className="p-3 text-success font-medium">Full + Reschedule</td>
                <td className="p-3 text-info font-medium">View + Reschedule</td>
                <td className="p-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Bookings &amp; Reservations Tab</td>
                <td className="p-3 text-stone">View holds/bookings, check-in/out, close, notes &amp; PDFs</td>
                <td className="p-3 text-success font-medium">Full + Edit/Close</td>
                <td className="p-3 text-success font-medium">Full + Edit/Close</td>
                <td className="p-3 text-info font-medium">Check-in/out, Close, Notes</td>
                <td className="p-3 text-stone">View + PDF download</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Booking Emails &amp; PDFs</td>
                <td className="p-3 text-stone">Send Invoice, Receipt, Agreement &amp; Bond PDFs + resend email</td>
                <td className="p-3 text-success font-medium">Send &amp; Download</td>
                <td className="p-3 text-success font-medium">Send &amp; Download</td>
                <td className="p-3 text-success font-medium">Send &amp; Download</td>
                <td className="p-3 text-stone">Download only (no send)</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Payments, Refunds &amp; Cancels</td>
                <td className="p-3 text-stone">Collect deposit balance, issue refunds, extend or cancel</td>
                <td className="p-3 text-success font-medium">Full financial control</td>
                <td className="p-3 text-success font-medium">Full financial control</td>
                <td className="p-3 text-stone">View only (no refund/cancel)</td>
                <td className="p-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Fleet &amp; Vehicle Archive</td>
                <td className="p-3 text-stone">Add/edit vehicles, maintenance blocks, archive/unarchive</td>
                <td className="p-3 text-success font-medium">Add, Edit &amp; Archive</td>
                <td className="p-3 text-success font-medium">Add, Edit &amp; Archive</td>
                <td className="p-3 text-info font-medium">View &amp; Inspection updates</td>
                <td className="p-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Quotes, Customers &amp; Reports</td>
                <td className="p-3 text-stone">View quotes/CRM, edit customer notes, inspect analytics</td>
                <td className="p-3 text-success font-medium">Full access</td>
                <td className="p-3 text-success font-medium">Full access</td>
                <td className="p-3 text-info font-medium">View + Customer notes</td>
                <td className="p-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Audit Log</td>
                <td className="p-3 text-stone">Filter history (including document emails), inspect JSON, export CSV</td>
                <td className="p-3 text-success font-medium">Full + CSV export</td>
                <td className="p-3 text-success font-medium">Full + CSV export</td>
                <td className="p-3 text-info font-medium">View + Filter + CSV</td>
                <td className="p-3 text-info font-medium">View + Filter + CSV</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Staff &amp; System Settings</td>
                <td className="p-3 text-stone">Invite/manage staff roles, business &amp; operational settings</td>
                <td className="p-3 text-success font-medium">Full access</td>
                <td className="p-3 text-stone">Settings only (no staff admin)</td>
                <td className="p-3 text-stone">No access</td>
                <td className="p-3 text-stone">No access</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

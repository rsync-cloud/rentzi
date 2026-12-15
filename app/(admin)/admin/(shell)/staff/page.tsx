export const dynamic = "force-dynamic";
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

  const activeCount = staffProfiles.filter((s) => s.active).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">TEAM &amp; ROLES</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">
            Staff
          </h1>
          <p className="mt-1 text-sm text-stone">
            {staffProfiles.length} total accounts &middot; {activeCount} active
          </p>
        </div>
        {auth.role === "super_admin" && (
          <Link
            href="/admin/staff/invite"
            className="rounded-full bg-rust px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rust-dark"
          >
            + Invite staff
          </Link>
        )}
      </header>

      <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Since</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-fog/70">
            {staffProfiles.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-sm text-stone">
                  No staff members yet.
                </td>
              </tr>
            )}
            {staffProfiles.map((s) => (
              <tr key={s.id} className="transition-colors hover:bg-bone/40">
                <td className="px-4 py-3.5 font-medium text-ink">
                  {s.firstName} {s.lastName}
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-stone">{s.user.email}</td>
                <td className="px-4 py-3.5">
                  <Badge
                    variant={
                      s.user.role === "super_admin"
                        ? "error"
                        : s.user.role === "manager"
                          ? "warning"
                          : "default"
                    }
                  >
                    {ROLE_LABEL[s.user.role] ?? s.user.role}
                  </Badge>
                </td>
                <td className="px-4 py-3.5">
                  <Badge variant={s.active ? "success" : "default"}>
                    {s.active ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className="px-4 py-3.5 text-xs text-stone">{formatDate(s.createdAt)}</td>
                <td className="px-4 py-3.5 text-right">
                  <Link
                    href={`/admin/staff/${s.id}`}
                    className="inline-flex rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                  >
                    Manage
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-bush">ACCESS GUIDE</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Role Permissions &amp; Feature Matrix
          </h2>
          <p className="mt-1 text-xs text-stone">
            Write actions require MFA verification (AAL2) when enrolled on the staff account.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-fog">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-fog bg-bone/80 uppercase tracking-wider text-stone">
              <tr>
                <th className="px-3.5 py-3">Portal Tab / Feature</th>
                <th className="px-3.5 py-3">Capability Scope</th>
                <th className="px-3.5 py-3">Super Admin</th>
                <th className="px-3.5 py-3">Manager</th>
                <th className="px-3.5 py-3">Staff</th>
                <th className="px-3.5 py-3">Read-only</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70 text-ink">
              <tr>
                <td className="px-3.5 py-3 font-medium">Dashboard &amp; Calendar</td>
                <td className="px-3.5 py-3 text-stone">View ops queue, KPIs, calendar &amp; reschedule</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full + Reschedule</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full + Reschedule</td>
                <td className="px-3.5 py-3 font-medium text-sky-700">View + Reschedule</td>
                <td className="px-3.5 py-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="px-3.5 py-3 font-medium">Bookings &amp; Reservations</td>
                <td className="px-3.5 py-3 text-stone">Holds/bookings, check-in/out, close &amp; notes</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full + Edit/Close</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full + Edit/Close</td>
                <td className="px-3.5 py-3 font-medium text-sky-700">Check-in/out &amp; Close</td>
                <td className="px-3.5 py-3 text-stone">View + PDF download</td>
              </tr>
              <tr>
                <td className="px-3.5 py-3 font-medium">Booking Emails &amp; PDFs</td>
                <td className="px-3.5 py-3 text-stone">Send Invoice, Receipt, Agreement &amp; Bond PDFs</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Send &amp; Download</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Send &amp; Download</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Send &amp; Download</td>
                <td className="px-3.5 py-3 text-stone">Download only</td>
              </tr>
              <tr>
                <td className="px-3.5 py-3 font-medium">Payments, Refunds &amp; Cancels</td>
                <td className="px-3.5 py-3 text-stone">Collect balance, refunds, extend or cancel</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full financial</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full financial</td>
                <td className="px-3.5 py-3 text-stone">View only</td>
                <td className="px-3.5 py-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="px-3.5 py-3 font-medium">Fleet &amp; Vehicle Archive</td>
                <td className="px-3.5 py-3 text-stone">Add/edit vehicles, maintenance blocks &amp; archive</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Add, Edit &amp; Archive</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Add, Edit &amp; Archive</td>
                <td className="px-3.5 py-3 font-medium text-sky-700">View &amp; Inspections</td>
                <td className="px-3.5 py-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="px-3.5 py-3 font-medium">Quotes, Customers &amp; Reports</td>
                <td className="px-3.5 py-3 text-stone">Quotes, CRM notes &amp; analytics</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full access</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full access</td>
                <td className="px-3.5 py-3 font-medium text-sky-700">View + CRM notes</td>
                <td className="px-3.5 py-3 text-stone">View only</td>
              </tr>
              <tr>
                <td className="px-3.5 py-3 font-medium">Audit Log</td>
                <td className="px-3.5 py-3 text-stone">Filter mutations, inspect JSON &amp; export CSV</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full + CSV</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full + CSV</td>
                <td className="px-3.5 py-3 font-medium text-sky-700">View + CSV</td>
                <td className="px-3.5 py-3 font-medium text-sky-700">View + CSV</td>
              </tr>
              <tr>
                <td className="px-3.5 py-3 font-medium">Staff &amp; System Settings</td>
                <td className="px-3.5 py-3 text-stone">Invite/manage staff roles &amp; settings</td>
                <td className="px-3.5 py-3 font-medium text-emerald-700">Full access</td>
                <td className="px-3.5 py-3 text-stone">Settings only</td>
                <td className="px-3.5 py-3 text-stone">No access</td>
                <td className="px-3.5 py-3 text-stone">No access</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

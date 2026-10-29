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
    </div>
  );
}

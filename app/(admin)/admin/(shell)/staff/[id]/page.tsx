import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { StaffManagePanel } from "@/components/admin/staff-manage-panel";

export default async function StaffDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : auth.reason === "mfa_required" ? "/admin/mfa" : "/admin/staff");

  const { id } = await params;
  const staff = await prisma.staffProfile.findUnique({
    where: { id },
    include: { user: { select: { id: true, email: true, role: true, createdAt: true } } },
  });
  if (!staff) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/staff" className="text-xs text-stone hover:text-ink">← Staff</Link>
      <div>
        <p className="eyebrow">STAFF</p>
        <h1 className="mt-2 text-3xl text-ink">{staff.firstName} {staff.lastName}</h1>
        <p className="mt-2 text-sm text-stone">
          {staff.user.email}{" "}
          <Badge variant={staff.user.role === "super_admin" ? "error" : staff.user.role === "manager" ? "warning" : "default"}>
            {staff.user.role}
          </Badge>{" "}
          <Badge variant={staff.active ? "success" : "default"}>
            {staff.active ? "Active" : "Inactive"}
          </Badge>
        </p>
      </div>

      <dl className="grid gap-2 rounded-sm border border-fog bg-white p-6 text-sm sm:grid-cols-2">
        <div className="flex justify-between border-b border-fog/60 pb-2">
          <dt className="text-stone">Joined</dt>
          <dd className="text-ink">{formatDate(staff.createdAt)}</dd>
        </div>
        <div className="flex justify-between border-b border-fog/60 pb-2">
          <dt className="text-stone">Locations</dt>
          <dd className="text-ink">{staff.locationIds.length > 0 ? staff.locationIds.join(", ") : "All"}</dd>
        </div>
        <div className="flex justify-between border-b border-fog/60 pb-2">
          <dt className="text-stone">MFA</dt>
          <dd className="text-ink">{staff.mfaEnabled ? "Enrolled" : "Not enrolled"}</dd>
        </div>
      </dl>

      <StaffManagePanel
        staffProfileId={staff.id}
        userId={staff.user.id}
        currentRole={staff.user.role}
        currentActive={staff.active}
        isSelf={staff.user.id === auth.user.id}
      />
    </div>
  );
}

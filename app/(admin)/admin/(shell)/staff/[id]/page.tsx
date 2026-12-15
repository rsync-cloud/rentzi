export const dynamic = "force-dynamic";
import { parseStringArray } from "@/lib/json-array";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { StaffManagePanel } from "@/components/admin/staff-manage-panel";

export default async function StaffDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    redirect(
      auth.reason === "unauthenticated"
        ? "/admin/login"
        : auth.reason === "mfa_required"
          ? "/admin/mfa"
          : "/admin/staff",
    );
  }

  const { id } = await params;
  const staff = await prisma.staffProfile.findUnique({
    where: { id },
    include: { user: { select: { id: true, email: true, role: true, createdAt: true } } },
  });
  if (!staff) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/admin/staff"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition-colors hover:text-ink"
      >
        &larr; Back to staff
      </Link>

      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">STAFF PROFILE</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">
          {staff.firstName} {staff.lastName}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-stone">
          <span className="font-mono text-xs">{staff.user.email}</span>
          <Badge
            variant={
              staff.user.role === "super_admin"
                ? "error"
                : staff.user.role === "manager"
                  ? "warning"
                  : "default"
            }
          >
            {staff.user.role}
          </Badge>
          <Badge variant={staff.active ? "success" : "default"}>
            {staff.active ? "Active" : "Inactive"}
          </Badge>
        </div>
      </header>

      <dl className="grid gap-3 rounded-3xl border border-fog bg-white p-5 text-sm shadow-xs sm:grid-cols-3 sm:p-6">
        <div className="rounded-2xl border border-fog bg-bone/50 p-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone">Joined</dt>
          <dd className="mt-1 font-medium text-ink">{formatDate(staff.createdAt)}</dd>
        </div>
        <div className="rounded-2xl border border-fog bg-bone/50 p-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone">Locations</dt>
          <dd className="mt-1 font-medium text-ink">
            {parseStringArray(staff.locationIds).length > 0 ? parseStringArray(staff.locationIds).join(", ") : "All"}
          </dd>
        </div>
        <div className="rounded-2xl border border-fog bg-bone/50 p-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone">MFA</dt>
          <dd className="mt-1 font-medium text-ink">
            {staff.mfaEnabled ? "Enrolled" : "Not enrolled"}
          </dd>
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

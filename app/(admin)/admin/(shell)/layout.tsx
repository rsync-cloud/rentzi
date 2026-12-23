export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { Sidebar } from "@/components/admin/sidebar";
import { Topbar } from "@/components/admin/topbar";
import { AdminIdleGuard } from "@/components/admin/admin-idle-guard";
import { prisma } from "@/lib/prisma";

export default async function AdminShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireRead();
  if (!auth.ok) {
    redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");
  }

  const pendingReviewsCount = await prisma.review.count({ where: { status: "Pending" } });

  return (
    <div className="flex min-h-dvh bg-white">
      <AdminIdleGuard />
      <Sidebar role={auth.role} pendingReviewsCount={pendingReviewsCount} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

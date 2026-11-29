import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { formatNZD } from "@/lib/format";
import { ExtrasTable } from "@/components/admin/extras-table";

export const metadata = { title: "Extras" };

// Reserved names that the pricing engine special-cases. These must never be
// renamed or deleted - the engine looks them up by name.
const RESERVED_EXTRA_NAMES = ["Additional driver", "After-hours pickup"];

export default async function ExtrasPage() {
  const auth = await requireRole(["super_admin", "manager"]);
  if (!auth.ok) {
    redirect(
      auth.reason === "unauthenticated"
        ? "/admin/login"
        : auth.reason === "mfa_required"
          ? "/admin/mfa"
          : "/admin",
    );
  }

  const extras = await prisma.extra.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { bookingItems: true } },
    },
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">FLEET</p>
        <h1 className="mt-2 text-2xl font-display font-semibold text-ink md:text-3xl">
          Extras
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-stone">
          Optional add-ons customers can select during booking (Step 2). Each
          extra can be priced per-day or as a one-time flat fee. Only{" "}
          <strong className="text-ink">active</strong> extras appear on the
          customer booking form.
        </p>
      </header>

      <div className="rounded-sm border border-fog bg-bone px-4 py-3 text-xs text-stone">
        <strong className="text-ink">Reserved names:</strong>{" "}
        <span className="font-mono">Additional driver</span> and{" "}
        <span className="font-mono">After-hours pickup</span> are handled
        by the pricing engine automatically and cannot be renamed or deleted.
        Additional driver is driven by the second-driver flag at Step 4; the
        after-hours fee is calculated from business hours at booking time.
      </div>

      <ExtrasTable
        extras={extras.map((e) => ({
          id: e.id,
          name: e.name,
          description: e.description,
          pricePerDay: e.pricePerDay,
          flatPrice: e.flatPrice,
          active: e.active,
          sortOrder: e.sortOrder,
          usageCount: e._count.bookingItems,
          isReserved: RESERVED_EXTRA_NAMES.includes(e.name),
        }))}
        canDelete={true}
      />
    </div>
  );
}

export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { getOutOfHoursFeeCents } from "@/lib/business-hours";
import { ExtrasTable } from "@/components/admin/extras-table";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Extras" };

const AFTER_HOURS_NAME = "After-hours pickup / drop-off";
const LEGACY_AFTER_HOURS_NAME = "After-hours pickup";
const ADDITIONAL_DRIVER_NAME = "Additional driver";

function pinnedRank(name: string): number {
  if (name === ADDITIONAL_DRIVER_NAME) return 0;
  if (name === AFTER_HOURS_NAME || name === LEGACY_AFTER_HOURS_NAME) return 1;
  return 2;
}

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

  const [rawExtras, outOfHoursFeeCents] = await Promise.all([
    prisma.extra.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { bookingItems: true } },
      },
    }),
    getOutOfHoursFeeCents(),
  ]);

  const mapped = rawExtras.map((e) => {
    const isAfterHours =
      e.name === AFTER_HOURS_NAME || e.name === LEGACY_AFTER_HOURS_NAME;
    const isAdditionalDriver = e.name === ADDITIONAL_DRIVER_NAME;
    const displayName = isAfterHours ? AFTER_HOURS_NAME : e.name;
    const effectiveFlatPrice = isAfterHours ? outOfHoursFeeCents : e.flatPrice;

    return {
      id: e.id,
      name: displayName,
      description: e.description,
      pricePerDay: e.pricePerDay,
      pricePerHour: e.pricePerHour,
      flatPrice: effectiveFlatPrice,
      active: e.active,
      sortOrder: e.sortOrder,
      usageCount: e._count.bookingItems,
      isReserved: isAfterHours || isAdditionalDriver,
    };
  });

  // 1) Pinned reserved extras on top, 2) Active extras in custom sortOrder, 3) Inactive extras at end
  mapped.sort((a, b) => {
    const pa = pinnedRank(a.name);
    const pb = pinnedRank(b.name);
    if (pa !== pb) return pa - pb;
    if (pa === 2 && a.active !== b.active) return a.active ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="space-y-6">
      <header className="rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <p className="eyebrow text-rust">FLEET</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
          Extras
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone">
          Optional add-ons and fees supporting <strong className="text-ink">per-day</strong>,{" "}
          <strong className="text-ink">per-hour</strong>, or{" "}
          <strong className="text-ink">flat one-time</strong> pricing. Drag non-reserved active rows to set display order; inactive extras automatically move to the end.
        </p>
      </header>

      <div className="rounded-3xl border border-fog bg-bone/70 px-5 py-4 text-xs leading-relaxed text-stone shadow-2xs">
        <span className="inline-flex items-center font-semibold text-ink">
          Ordering &amp; pricing rules
          <FieldHint text="Additional driver and After-hours pickup / drop-off stay fixed at the top; active extras can be dragged into position; inactive extras move to the bottom." />
        </span>{" "}
        <span className="font-mono text-ink">{ADDITIONAL_DRIVER_NAME}</span> and{" "}
        <span className="font-mono text-ink">{AFTER_HOURS_NAME}</span> stay fixed at the top with editable rates. Drag active extras to reorder and confirm in the pop-up.
      </div>

      <ExtrasTable extras={mapped} canDelete={true} />
    </div>
  );
}

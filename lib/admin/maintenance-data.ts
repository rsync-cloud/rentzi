import { prisma } from "@/lib/prisma";

export type ComplianceSeverity = "ok" | "warning" | "urgent" | "overdue";

export type ComplianceRow = {
  id: string;
  rego: string;
  make: string;
  model: string;
  year: number;
  location: string;
  category: string;
  status: string;
  odometer: number;
  wofExpiry: Date | null;
  regoExpiry: Date | null;
  serviceDueDate: Date | null;
  serviceDueOdometer: number | null;
  inspectionExpiry: Date | null;
  worstSeverity: ComplianceSeverity;
  activeBlockCount: number;
};

function severityOf(date: Date | null, now: Date): ComplianceSeverity {
  if (!date) return "ok";
  const daysUntil = Math.floor((date.getTime() - now.getTime()) / 86_400_000);
  if (daysUntil < 0) return "overdue";
  if (daysUntil <= 7) return "urgent";
  if (daysUntil <= 30) return "warning";
  return "ok";
}

const SEV_ORDER: Record<ComplianceSeverity, number> = { overdue: 0, urgent: 1, warning: 2, ok: 3 };

export async function getComplianceRows(): Promise<ComplianceRow[]> {
  const now = new Date();
  const vehicles = await prisma.vehicle.findMany({
    where: { archived: false },
    include: {
      location: true,
      category: true,
      blocks: {
        where: { endDate: { gte: now } },
        select: { id: true },
      },
    },
    orderBy: { rego: "asc" },
  });

  return vehicles
    .map((v) => {
      const severities: ComplianceSeverity[] = [
        severityOf(v.wofExpiry, now),
        severityOf(v.regoExpiry, now),
        severityOf(v.serviceDueDate, now),
        severityOf(v.inspectionExpiry, now),
      ];
      const worst = severities.reduce<ComplianceSeverity>(
        (acc, cur) => (SEV_ORDER[cur] < SEV_ORDER[acc] ? cur : acc),
        "ok",
      );
      return {
        id: v.id,
        rego: v.rego,
        make: v.make,
        model: v.model,
        year: v.year,
        location: v.location.name,
        category: v.category.name,
        status: v.status,
        odometer: v.odometer,
        wofExpiry: v.wofExpiry,
        regoExpiry: v.regoExpiry,
        serviceDueDate: v.serviceDueDate,
        serviceDueOdometer: v.serviceDueOdometer,
        inspectionExpiry: v.inspectionExpiry,
        worstSeverity: worst,
        activeBlockCount: v.blocks.length,
      };
    })
    .sort((a, b) => SEV_ORDER[a.worstSeverity] - SEV_ORDER[b.worstSeverity] || a.rego.localeCompare(b.rego));
}

export async function getVehicleMaintenanceData(vehicleId: string) {
  const [vehicle, serviceHistory, blocks] = await Promise.all([
    prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: { location: true, category: true },
    }),
    prisma.maintenanceRecord.findMany({
      where: { vehicleId },
      orderBy: { date: "desc" },
      take: 50,
    }),
    prisma.vehicleBlock.findMany({
      where: {
        vehicleId,
        endDate: { gte: new Date(Date.now() - 7 * 86_400_000) },
      },
      orderBy: { startDate: "asc" },
      take: 20,
    }),
  ]);
  if (!vehicle) return null;
  return { vehicle, serviceHistory, blocks };
}

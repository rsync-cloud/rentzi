export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRead } from "@/lib/auth/guard";

function csvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET() {
  const auth = await requireRead();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let vehicles: Array<Record<string, unknown>> = [];
  try {
    vehicles = await prisma.vehicle.findMany({
      include: {
        category: { select: { name: true } },
        location: { select: { name: true } },
        expenses: { select: { amountCents: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch {
    vehicles = await prisma.vehicle.findMany({
      include: {
        category: { select: { name: true } },
        location: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  const headers = [
    "ID",
    "Make",
    "Model",
    "Year",
    "Rego",
    "VIN",
    "Chassis Number",
    "Category",
    "Location",
    "Status",
    "Odometer (km)",
    "Total Expenses (NZD)",
    "Archived",
  ];

  const rows = vehicles.map((v) => {
    const expList = Array.isArray(v.expenses)
      ? (v.expenses as Array<{ amountCents?: number }>)
      : [];
    const expenseNzd = (
      expList.reduce((sum, e) => sum + (e.amountCents ?? 0), 0) / 100
    ).toFixed(2);
    const cat = v.category as { name?: string } | null | undefined;
    const loc = v.location as { name?: string } | null | undefined;

    return [
      csvCell(v.id),
      csvCell(v.make),
      csvCell(v.model),
      csvCell(v.year),
      csvCell(v.rego),
      csvCell(v.vin ?? ""),
      csvCell(v.chassisNumber ?? ""),
      csvCell(cat?.name ?? ""),
      csvCell(loc?.name ?? ""),
      csvCell(v.status),
      csvCell(v.odometer),
      csvCell(expenseNzd),
      csvCell(v.archived ? "Yes" : "No"),
    ].join(",");
  });

  const csv = [headers.map(csvCell).join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="rentzi-vehicles.csv"',
    },
  });
}

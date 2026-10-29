import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateQuotePdf } from "@/lib/pdf/generate-quote-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const token = request.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const quote = await prisma.quote.findFirst({ where: { id, accessToken: token } });
  if (!quote) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const category = await prisma.vehicleCategory.findUnique({ where: { slug: quote.categorySlug } });
  const business = await prisma.setting.findUnique({ where: { key: "business" } });
  const bd = (business?.valueJson ?? {}) as { name?: string; gstNumber?: string; email?: string; phone?: string };

  try {
    const pdf = await generateQuotePdf({
      reference: quote.reference,
      fullName: quote.fullName,
      email: quote.email,
      phone: quote.phone,
      pickupLocationName: quote.pickupLocationName,
      returnLocationName: quote.returnLocationName,
      pickupDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(quote.pickupDate),
      pickupTimeLabel: quote.pickupTime,
      returnDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(quote.returnDate),
      returnTimeLabel: quote.returnTime,
      categoryName: category?.name ?? quote.categorySlug,
      days: quote.days,
      baseAmount: quote.baseAmount,
      discountLabel: quote.discountLabel,
      discountAmount: quote.discountAmount,
      gstAmount: quote.gstAmount,
      totalAmount: quote.totalAmount,
      expiresAtLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(quote.expiresAt),
      issuedAtLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "long" }).format(quote.createdAt),
      business: {
        name: bd.name ?? "FernDrive Limited",
        gstNumber: bd.gstNumber ?? null,
        email: bd.email ?? "hello@ferndrive.co.nz",
        phone: bd.phone ?? "09 555 0100",
        address: "Auckland & Hamilton",
      },
    });

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="ferndrive-quote-${quote.reference}.pdf"`,
      },
    });
  } catch (e) {
    console.error("[quote-pdf] generation failed:", e);
    return NextResponse.json({ error: "PDF generation failed" }, { status: 500 });
  }
}

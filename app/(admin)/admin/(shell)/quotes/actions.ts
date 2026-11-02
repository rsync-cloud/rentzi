"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { getBusinessInfo } from "@/lib/settings";
import { fmtNZ } from "@/lib/nz-time";
import { formatNZD } from "@/lib/format";
import { generateQuotePdf } from "@/lib/pdf/generate-quote-pdf";
import { sendQuoteEmail } from "@/lib/email/send-quote-email";
import { prettyCategory } from "@/lib/admin/quotes-data";
import type { QuoteData } from "@/lib/pdf/quote-document";

export async function resendQuoteEmail(
  quoteId: string,
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
  if (!quote) return { ok: false, error: "Quote not found." };
  if (!quote.email) return { ok: false, error: "Quote has no email on file." };

  const business = await getBusinessInfo();
  const categoryName = prettyCategory(quote.categorySlug);
  const expiresAtLabel = fmtNZ(quote.expiresAt);

  const pdfData: QuoteData = {
    reference: quote.reference,
    fullName: quote.fullName,
    email: quote.email,
    phone: quote.phone,
    pickupLocationName: quote.pickupLocationName,
    returnLocationName: quote.returnLocationName,
    pickupDateLabel: fmtNZ(quote.pickupDate),
    pickupTimeLabel: quote.pickupTime,
    returnDateLabel: fmtNZ(quote.returnDate),
    returnTimeLabel: quote.returnTime,
    categoryName,
    days: quote.days,
    baseAmount: quote.baseAmount,
    discountLabel: quote.discountLabel,
    discountAmount: quote.discountAmount,
    gstAmount: quote.gstAmount,
    totalAmount: quote.totalAmount,
    expiresAtLabel,
    issuedAtLabel: fmtNZ(quote.createdAt),
    business: {
      name: business.name || "FernDrive",
      gstNumber: business.gstNumber || null,
      email: business.email || "",
      phone: business.phone || "",
      address: "",
    },
  };

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await generateQuotePdf(pdfData);
  } catch (e) {
    console.error("[quotes/resend] PDF generation failed:", e);
    return { ok: false, error: "Failed to generate PDF. Please try again." };
  }

  await sendQuoteEmail({
    fullName: quote.fullName,
    email: quote.email,
    reference: quote.reference,
    categoryName,
    days: quote.days,
    totalLabel: formatNZD(quote.totalAmount),
    expiresAtLabel,
    quoteId: quote.id,
    accessToken: quote.accessToken,
    pdfBuffer,
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "quote.resend_email",
    entity: "Quote",
    entityId: quote.id,
    after: { to: quote.email, reference: quote.reference },
  });

  revalidatePath("/admin/quotes");
  return { ok: true, email: quote.email };
}

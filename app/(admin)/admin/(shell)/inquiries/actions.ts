"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

const VALID_STATUSES = ["New", "Contacted", "Converted", "Lost"];

export async function updateInquiryStatus(
  leadId: string,
  newStatus: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };
  if (!VALID_STATUSES.includes(newStatus)) return { ok: false, error: "Invalid status." };

  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) return { ok: false, error: "Inquiry not found." };

  await prisma.lead.update({
    where: { id: leadId },
    data: { status: newStatus },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "lead.update_status",
    entity: "Lead",
    entityId: leadId,
    before: { status: lead.status },
    after: { status: newStatus },
  });

  revalidatePath("/admin/inquiries");
  revalidatePath("/admin");
  return { ok: true };
}

export async function updateInquiryNotes(
  leadId: string,
  notes: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  await prisma.lead.update({
    where: { id: leadId },
    data: { notes: notes || null },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "lead.update_notes",
    entity: "Lead",
    entityId: leadId,
    after: { notes },
  });

  revalidatePath("/admin/inquiries");
  return { ok: true };
}

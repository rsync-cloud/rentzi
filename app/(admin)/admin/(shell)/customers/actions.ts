"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";

export async function updateCustomerNotes(
  customerId: string,
  notes: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireWrite();
  if (!auth.ok) return { ok: false, error: "Unauthorized." };

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) return { ok: false, error: "Customer not found." };

  await prisma.customer.update({
    where: { id: customerId },
    data: { notes: notes.trim() || null },
  });

  await writeAuditLog({
    userId: auth.user.id,
    action: "customer.update_notes",
    entity: "Customer",
    entityId: customerId,
    before: { notes: customer.notes },
    after: { notes },
  });

  revalidatePath(`/admin/customers/${customerId}`);
  return { ok: true };
}

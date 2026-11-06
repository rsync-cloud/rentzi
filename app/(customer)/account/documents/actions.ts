"use server";

import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const BUCKET = "customer-documents";

export async function getLicenceUploadUrl(
  side: "front" | "back",
  contentType: string,
): Promise<{ ok: true; signedUrl: string; publicUrl: string } | { ok: false; error: string }> {
  const auth = await requireCustomer();
  if (!auth.ok || !auth.customer) return { ok: false, error: "Not signed in." };

  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
    return { ok: false, error: "Only JPG, PNG, or WebP files are accepted." };
  }

  const admin = createSupabaseAdminClient();
  const ext = contentType.split("/")[1];
  const path = `${auth.customer.id}/licence-${side}-${Date.now()}.${ext}`;

  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not generate upload URL." };
  }

  const publicUrl = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  return { ok: true, signedUrl: data.signedUrl, publicUrl };
}

export async function recordLicenceUpload(
  side: "front" | "back",
  publicUrl: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireCustomer();
  if (!auth.ok || !auth.customer) return { ok: false, error: "Not signed in." };

  await prisma.customer.update({
    where: { id: auth.customer.id },
    data: side === "front" ? { licenceImageFront: publicUrl } : { licenceImageBack: publicUrl },
  });

  revalidatePath("/account/documents");
  return { ok: true };
}

export async function deleteLicencePhoto(
  side: "front" | "back",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireCustomer();
  if (!auth.ok || !auth.customer) return { ok: false, error: "Not signed in." };

  const customer = await prisma.customer.findUnique({
    where: { id: auth.customer.id },
  });
  if (!customer) return { ok: false, error: "Customer record not found." };

  const currentUrl = side === "front" ? customer.licenceImageFront : customer.licenceImageBack;
  if (!currentUrl) return { ok: true }; // already empty

  // Extract the storage path
  let path: string | null = null;
  if (currentUrl.startsWith("http")) {
    const match = currentUrl.match(/\/object\/(?:public|sign|authenticated)\/[^/]+\/([^?]+)/);
    if (match) path = decodeURIComponent(match[1]);
  } else {
    path = currentUrl;
  }

  // Delete from storage (best-effort - if the file is gone, we still clear the DB field)
  if (path) {
    try {
      const admin = createSupabaseAdminClient();
      await admin.storage.from(BUCKET).remove([path]);
    } catch (e) {
      console.warn("[deleteLicencePhoto] storage delete failed (continuing):", e);
    }
  }

  await prisma.customer.update({
    where: { id: auth.customer.id },
    data: side === "front" ? { licenceImageFront: null } : { licenceImageBack: null },
  });

  revalidatePath("/account/documents");
  return { ok: true };
}


"use server";

import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import {
  createSignedR2UploadUrl,
  deleteR2Object,
  extractR2KeyFromStoredValue,
} from "@/lib/storage";

export async function getLicenceUploadUrl(
  side: "front" | "back",
  contentType: string,
): Promise<{ ok: true; signedUrl: string; publicUrl: string } | { ok: false; error: string }> {
  const auth = await requireCustomer();
  if (!auth.ok || !auth.customer) return { ok: false, error: "Not signed in." };

  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
    return { ok: false, error: "Only JPG, PNG, or WebP files are accepted." };
  }

  const ext = contentType.split("/")[1];
  const key = `customers/${auth.customer.id}/licence-${side}-${Date.now()}.${ext}`;
  const signedUrl = await createSignedR2UploadUrl({
    key,
    contentType,
    maxBytes: 10 * 1024 * 1024,
  });

  return { ok: true, signedUrl, publicUrl: key };
}

export async function recordLicenceUpload(
  side: "front" | "back",
  publicUrl: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireCustomer();
  if (!auth.ok || !auth.customer) return { ok: false, error: "Not signed in." };

  const cleanKey = extractR2KeyFromStoredValue(publicUrl) ?? publicUrl.trim();
  if (!cleanKey) return { ok: false, error: "Invalid image key." };

  await prisma.customer.update({
    where: { id: auth.customer.id },
    data: side === "front" ? { licenceImageFront: cleanKey } : { licenceImageBack: cleanKey },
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
  if (!currentUrl) return { ok: true };

  const key = extractR2KeyFromStoredValue(currentUrl);
  if (key) {
    try {
      await deleteR2Object(key);
    } catch (e) {
      console.warn("[deleteLicencePhoto] R2 delete failed (continuing):", e);
    }
  }

  await prisma.customer.update({
    where: { id: auth.customer.id },
    data: side === "front" ? { licenceImageFront: null } : { licenceImageBack: null },
  });

  revalidatePath("/account/documents");
  return { ok: true };
}

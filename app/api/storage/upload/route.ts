import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getActiveSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "application/pdf",
]);

const MAX_BYTES = 10 * 1024 * 1024;

type R2PutBucket = {
  put(
    key: string,
    value: ArrayBuffer | ReadableStream,
    opts?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
};

async function canUploadCustomerKey(userId: string, role: string, key: string): Promise<boolean> {
  if (["super_admin", "manager", "staff"].includes(role)) {
    return true;
  }
  const parts = key.split("/");
  const keyCustomerId = parts[1];
  if (!keyCustomerId) return false;
  const customer = await prisma.customer.findFirst({
    where: { id: keyCustomerId, userId },
    select: { id: true },
  });
  return Boolean(customer);
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawKey = request.nextUrl.searchParams.get("key") ?? "";
    const key = decodeURIComponent(rawKey).replace(/^\/+/, "");
    if (!key || key.includes("..")) {
      return NextResponse.json({ error: "Invalid storage key" }, { status: 400 });
    }

    const allowedPrefix =
      key.startsWith("customers/") ||
      key.startsWith("inspections/") ||
      key.startsWith("vehicles/") ||
      key.startsWith("categories/");
    if (!allowedPrefix) {
      return NextResponse.json({ error: "Forbidden key prefix" }, { status: 403 });
    }

    const isStaff = ["super_admin", "manager", "staff"].includes(session.role);
    if (key.startsWith("customers/")) {
      const allowed = await canUploadCustomerKey(session.id, session.role, key);
      if (!allowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else if (!isStaff) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const contentType =
      request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ||
      "application/octet-stream";
    if (!ALLOWED_TYPES.has(contentType)) {
      return NextResponse.json({ error: "Unsupported media type" }, { status: 415 });
    }

    const lenHeader = request.headers.get("content-length");
    if (lenHeader && Number(lenHeader) > MAX_BYTES) {
      return NextResponse.json({ error: "File exceeds 10 MB limit" }, { status: 413 });
    }

    const buf = await request.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) {
      return NextResponse.json({ error: "Invalid file size" }, { status: 400 });
    }

    const cf = getCloudflareContext() as unknown as {
      env?: { rentzi_prod_media?: R2PutBucket; R2?: R2PutBucket };
    };
    const bucket = cf?.env?.rentzi_prod_media ?? cf?.env?.R2;
    if (!bucket) {
      return NextResponse.json({ error: "Storage binding unavailable" }, { status: 503 });
    }

    await bucket.put(key, buf, { httpMetadata: { contentType } });
    return NextResponse.json({
      ok: true,
      key,
      url: `/api/storage/read?key=${encodeURIComponent(key)}`,
    });
  } catch (err) {
    console.error("[api/storage/upload] error:", err);
    return NextResponse.json({ error: "Failed to upload object" }, { status: 500 });
  }
}

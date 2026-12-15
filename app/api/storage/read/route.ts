import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

type R2GetObject = {
  body: ReadableStream;
  httpMetadata?: { contentType?: string };
};

type R2GetBucket = {
  get(key: string): Promise<R2GetObject | null>;
};

export async function GET(request: NextRequest) {
  try {
    const rawKey = request.nextUrl.searchParams.get("key") ?? "";
    const key = decodeURIComponent(rawKey).replace(/^\/+/, "");
    if (!key || key.includes("..")) {
      return NextResponse.json({ error: "Invalid storage key" }, { status: 400 });
    }

    if (key.startsWith("customers/")) {
      const cookieStore = await cookies();
      if (!cookieStore.get("rentzi_session")?.value) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const cf = getCloudflareContext() as unknown as {
      env?: { rentzi_prod_media?: R2GetBucket; R2?: R2GetBucket };
    };
    const bucket = cf?.env?.rentzi_prod_media ?? cf?.env?.R2;
    if (!bucket) {
      return NextResponse.json({ error: "Storage binding unavailable" }, { status: 503 });
    }

    const obj = await bucket.get(key);
    if (!obj) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const contentType = obj.httpMetadata?.contentType || "application/octet-stream";
    return new NextResponse(obj.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": key.startsWith("customers/")
          ? "private, no-store"
          : "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[api/storage/read] error:", err);
    return NextResponse.json({ error: "Failed to read object" }, { status: 500 });
  }
}

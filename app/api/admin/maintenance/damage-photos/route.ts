export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { requireWrite } from "@/lib/auth/guard";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB per photo

export async function POST(req: NextRequest) {
  const auth = await requireWrite();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const formData = await req.formData();
  const entries = formData.getAll("files");
  const files = entries.filter((item): item is File => item instanceof File && item.size > 0);

  if (files.length === 0) {
    return NextResponse.json({ ok: false, error: "Select at least one image file." }, { status: 400 });
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads", "damage");
  await mkdir(uploadDir, { recursive: true });

  const urls: string[] = [];

  for (const file of files) {
    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { ok: false, error: `Unsupported file type for "${file.name}". Use JPG, PNG, WebP, or GIF.` },
        { status: 400 },
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { ok: false, error: `"${file.name}" exceeds the 8 MB limit.` },
        { status: 400 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
    await writeFile(path.join(uploadDir, fileName), bytes);
    urls.push(`/uploads/damage/${fileName}`);
  }

  return NextResponse.json({ ok: true, urls });
}

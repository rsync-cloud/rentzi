import { getCloudflareContext } from "@opennextjs/cloudflare";

type R2BucketLike = {
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream | Blob | string,
    opts?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
  delete(key: string): Promise<void>;
};

type CfStorageEnv = {
  rentzi_prod_media?: R2BucketLike;
  R2?: R2BucketLike;
  R2_BUCKET?: R2BucketLike;
  BUCKET?: R2BucketLike;
};

async function getR2Bucket(): Promise<R2BucketLike | null> {
  try {
    const cf = getCloudflareContext() as unknown as { env?: CfStorageEnv };
    return cf?.env?.rentzi_prod_media ?? cf?.env?.R2 ?? cf?.env?.R2_BUCKET ?? cf?.env?.BUCKET ?? null;
  } catch {
    return null;
  }
}

export function extractR2KeyFromStoredValue(stored: string | null | undefined): string | null {
  if (!stored) return null;
  const s = stored.trim();
  if (!s) return null;
  if (s.startsWith("/api/storage/upload") || s.startsWith("/api/storage/read")) {
    try {
      const u = new URL(s, "https://rentzi.co.nz");
      const k = u.searchParams.get("key");
      return k ? decodeURIComponent(k).replace(/^\//, "") : null;
    } catch {
      return null;
    }
  }
  if (s.startsWith("/api/storage/")) {
    return decodeURIComponent(s.slice("/api/storage/".length)).replace(/^\//, "");
  }
  if (s.startsWith("documents/")) {
    const rest = s.slice("documents/".length);
    if (rest.startsWith("customers/") || rest.startsWith("inspections/") || rest.startsWith("vehicles/")) {
      return rest.replace(/^\//, "");
    }
  }
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return u.pathname.replace(/^\//, "");
    } catch {
      return null;
    }
  }
  return s.replace(/^\//, "");
}

export function buildMediaPath(folder: string, filename?: string): string {
  const cleanFolder = folder.replace(/^\/+|\/+$/g, "");
  if (!filename) return cleanFolder;
  const cleanName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${cleanFolder}/${Date.now()}-${cleanName}`;
}

export async function putR2Object(
  key: string,
  body: ArrayBuffer | Uint8Array | string,
  contentType?: string,
): Promise<{ key: string; url: string }> {
  const bucket = await getR2Bucket();
  if (bucket) {
    await bucket.put(key, body, contentType ? { httpMetadata: { contentType } } : undefined);
  }
  return {
    key,
    url: `/api/storage/read?key=${encodeURIComponent(key)}`,
  };
}

export async function deleteR2Object(key: string): Promise<void> {
  const bucket = await getR2Bucket();
  if (bucket && typeof bucket.delete === "function") {
    await bucket.delete(key);
  }
}

export async function createSignedR2UploadUrl(
  input: string | { key: string; contentType?: string; maxBytes?: number },
): Promise<string> {
  const key = typeof input === "string" ? input : input.key;
  return `/api/storage/upload?key=${encodeURIComponent(key)}`;
}

export async function createSignedR2ReadUrl(
  key: string,
  _expiresInSeconds?: number,
): Promise<string | null> {
  if (!key) return null;
  return `/api/storage/read?key=${encodeURIComponent(key)}`;
}

export async function getInspectionPhotoUrl(storedOrKey: string): Promise<string | null> {
  const key = extractR2KeyFromStoredValue(storedOrKey);
  if (!key) return null;
  return createSignedR2ReadUrl(key);
}

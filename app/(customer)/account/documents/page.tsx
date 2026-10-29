import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { LicenceUploader } from "@/components/customer/licence-uploader";

export const metadata = { title: "Documents" };

const BUCKET = "customer-documents";

/**
 * Extract the storage path from whatever we have stored.
 * Stored value could be:
 *  - Full URL: https://x.supabase.co/storage/v1/object/public/bucket/path/file.jpg
 *  - Full URL (signed): https://x.supabase.co/storage/v1/object/sign/bucket/path/file.jpg\?token\=...
 *  - Just the path: path/file.jpg
 *  - Empty/null
 */
function extractPath(storedValue: string | null): string | null {
  if (!storedValue) return null;
  const trimmed = storedValue.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("http")) {
    const match = trimmed.match(/\/object\/(?:public|sign|authenticated)\/[^/]+\/([^?]+)/);
    if (!match) return null;
    return decodeURIComponent(match[1]);
  }
  return trimmed;
}

async function getSignedReadUrl(storedValue: string | null): Promise<string | null> {
  const path = extractPath(storedValue);
  if (!path) return null;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error || !data) {
    console.error("[documents] signed read URL failed for", path, error?.message);
    return null;
  }
  return data.signedUrl;
}

export default async function DocumentsPage() {
  const auth = await requireCustomer();
  if (!auth.ok) return null;

  const customer = auth.customer
    ? await prisma.customer.findUnique({ where: { id: auth.customer.id } })
    : null;

  const [frontUrl, backUrl] = await Promise.all([
    getSignedReadUrl(customer?.licenceImageFront ?? null),
    getSignedReadUrl(customer?.licenceImageBack ?? null),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">DOCUMENTS</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">Driver licence</h1>
        <p className="mt-2 text-sm text-stone">
          Upload a photo of your licence. We use it to verify your details at
          pickup. Stored encrypted, accessible only to FernDrive staff.
        </p>
      </header>

      {!auth.customer ? (
        <div className="rounded-sm border border-warning/40 bg-warning/5 p-4 text-sm text-warning">
          Please save your profile details first - that creates your customer record.
        </div>
      ) : (
        <LicenceUploader frontUrl={frontUrl} backUrl={backUrl} />
      )}
    </div>
  );
}

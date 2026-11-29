import Link from "next/link";
import { requireCustomer } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { LicenceUploader } from "@/components/customer/licence-uploader";

export const metadata = { title: "Documents" };

const BUCKET = "customer-documents";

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
      <header className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
        <p className="eyebrow">DOCUMENTS</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
          Driver licence
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone">
          Upload clear photos of the front and back of your licence so our team
          can verify your details smoothly at pickup. Stored encrypted and
          accessible only to authorised FernDrive staff.
        </p>
      </header>

      {!auth.customer ? (
        <div className="rounded-2xl border border-warning/40 bg-warning/5 p-5 text-sm text-warning">
          <p className="font-semibold">Complete your profile first</p>
          <p className="mt-1 text-xs text-stone">
            Save your personal details once to create your driver record before
            uploading licence images.
          </p>
          <Link
            href="/account/profile"
            className="mt-3 inline-block rounded-xl bg-rust px-4 py-2 text-xs font-semibold text-white hover:bg-rust-dark"
          >
            Go to profile &rarr;
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
          <LicenceUploader frontUrl={frontUrl} backUrl={backUrl} />
        </div>
      )}
    </div>
  );
}

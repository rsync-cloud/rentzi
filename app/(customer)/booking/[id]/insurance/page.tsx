export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";

export default async function InsuranceRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Step 3 was merged into Step 1 (configure). Preserve old bookmarks and
  // emails by redirecting - customer lands on the merged configurator.
  redirect(`/booking/${id}`);
}

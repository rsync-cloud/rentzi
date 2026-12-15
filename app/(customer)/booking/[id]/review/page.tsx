export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";

export default async function ReviewRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Review + terms + promo merged into /payment (Phase 2c). Old bookmarks,
  // emails, and browser history resolve cleanly.
  redirect(`/booking/${id}/payment`);
}

export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";

export default async function CalendarRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(sp)) {
    if (Array.isArray(val)) {
      for (const item of val) params.append(key, item);
    } else if (typeof val === "string" && val.length > 0) {
      params.set(key, val);
    }
  }
  const qs = params.toString();
  redirect(qs ? `/admin/reservations?${qs}` : "/admin/reservations");
}

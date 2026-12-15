export const dynamic = "force-dynamic";
import { NextResponse, type NextRequest } from "next/server";
import { requireWrite } from "@/lib/auth/guard";
import { writeAuditLog } from "@/lib/audit";
import { removeVehicleBlock } from "@/app/(admin)/admin/(shell)/maintenance/actions";

/**
 * Same-origin check for state-changing endpoints.
 *
 * Real browsers always send Origin (POST/XHR/fetch) OR Referer (form POST
 * without Origin). If neither is present, we treat it as same-origin - this
 * covers legitimate form submissions in every mainstream browser.
 *
 * This is defense-in-depth, not the only protection. The `SameSite=Lax`
 * attribute on Supabase's session cookies already prevents cross-site POST
 * from carrying the auth token. This check adds a second layer for cases
 * where SameSite is ever weakened or bypassed.
 */
function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";

  if (!origin && !referer) return true;

  if (!host) return false;

  const expected = `${proto}://${host}`;
  const check = origin ?? referer ?? "";
  return check === expected || check.startsWith(expected + "/");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Defense-in-depth layer 1: explicit session check.
  // Fails fast if unauthenticated or read_only, before any work runs.
  const auth = await requireWrite();
  if (!auth.ok) {
    await writeAuditLog({
      userId: null,
      action: "auth.csrf_block",
      entity: "VehicleBlock",
      entityId: "unknown",
      after: {
        path: request.nextUrl.pathname,
        reason: "not_authenticated",
      },
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Defense-in-depth layer 2: origin validation.
  if (!isSameOrigin(request)) {
    await writeAuditLog({
      userId: auth.user.id,
      action: "auth.csrf_block",
      entity: "VehicleBlock",
      entityId: "unknown",
      after: {
        path: request.nextUrl.pathname,
        reason: "cross_origin",
        origin: request.headers.get("origin"),
        referer: request.headers.get("referer"),
      },
    });
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  // Actual work
  const { id } = await params;
  const result = await removeVehicleBlock(id);
  const referer = request.headers.get("referer") ?? "/admin/maintenance";

  if (!result.ok) {
    return NextResponse.redirect(
      new URL(
        `/admin/maintenance?error=${encodeURIComponent(result.error)}`,
        referer,
      ),
    );
  }
  return NextResponse.redirect(new URL(referer));
}

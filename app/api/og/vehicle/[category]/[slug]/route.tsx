import { ImageResponse } from "next/og";

export const runtime = "nodejs";

function parseVehicleSlug(slug: string): { name: string; rego: string | null } {
  const parts = slug.split("-");
  const last = parts[parts.length - 1];
  const hasRego = /\d/.test(last) && last.length >= 5;
  const rego = hasRego ? last.toUpperCase() : null;
  const nameParts = hasRego ? parts.slice(0, -1) : parts;
  const name = nameParts
    .map((w) => (w.length >= 3 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
  return { name, rego };
}

function parseCategorySlug(slug: string): string {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ category: string; slug: string }> },
) {
  const { category, slug } = await params;
  const { name, rego } = parseVehicleSlug(slug);
  const categoryName = parseCategorySlug(category);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: "#1C1B18",
          color: "#F7F4EE",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 6,
              background: "#2A4D3A",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#F7F4EE",
              fontSize: 24,
              fontWeight: 700,
              fontFamily: "Georgia, serif",
            }}
          >
            F
          </div>
          <span
            style={{
              fontSize: 28,
              fontWeight: 700,
              fontFamily: "Georgia, serif",
              color: "#F7F4EE",
            }}
          >
            FernDrive
          </span>
          <span
            style={{
              marginLeft: "auto",
              fontSize: 18,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#B8542A",
            }}
          >
            {categoryName}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              fontSize: 96,
              fontWeight: 700,
              lineHeight: 1.02,
              letterSpacing: "-0.02em",
              fontFamily: "Georgia, serif",
            }}
          >
            {name}
          </div>
          <div style={{ width: 240, height: 8, background: "#B8542A", borderRadius: 2 }} />
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 22,
            color: "#D6D2C7",
            borderTop: "1px solid #3A3936",
            paddingTop: 24,
          }}
        >
          <span>New Zealand car rental - Auckland and Hamilton</span>
          {rego && (
            <span style={{ fontFamily: "ui-monospace, monospace", color: "#F7F4EE" }}>{rego}</span>
          )}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
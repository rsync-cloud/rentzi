export const dynamic = "force-dynamic";
import { ImageResponse } from "next/og";
import { getBusinessInfo } from "@/lib/settings";

export const alt = "Rentzi - New Zealand car rental";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadGoogleFont(
  family: string,
  weight: number,
  text: string,
): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(text)}&display=swap`;
    const css = await (await fetch(url)).text();
    const match = css.match(/src: url\(([^)]+)\)/);
    if (!match) return null;
    return await (await fetch(match[1])).arrayBuffer();
  } catch {
    return null;
  }
}

export default async function Image() {
  const business = await getBusinessInfo();
  const headingText = "The road is yours.";
  const brandText = "Rentzi";

  const [fraunces, instrument] = await Promise.all([
    loadGoogleFont("Fraunces", 700, headingText + brandText),
    loadGoogleFont("Instrument Sans", 400, "New Zealand car rental  Auckland  Hamilton"),
  ]);

  const fonts = [
    fraunces && { name: "Fraunces", data: fraunces, weight: 700 as const, style: "normal" as const },
    instrument && { name: "Instrument Sans", data: instrument, weight: 400 as const, style: "normal" as const },
  ].filter((f): f is NonNullable<typeof f> => Boolean(f));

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
          background: "#F7F4EE",
          color: "#1C1B18",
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
              fontFamily: fraunces ? "Fraunces" : "serif",
            }}
          >
            F
          </div>
          <span
            style={{
              fontSize: 32,
              fontWeight: 700,
              fontFamily: fraunces ? "Fraunces" : "serif",
              color: "#1C1B18",
            }}
          >
            {business.name || brandText}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              fontSize: 96,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.02em",
              fontFamily: fraunces ? "Fraunces" : "serif",
              color: "#1C1B18",
              maxWidth: 900,
            }}
          >
            {headingText}
          </div>
          <div
            style={{
              width: 240,
              height: 8,
              background: "#B8542A",
              borderRadius: 2,
            }}
          />
          <div
            style={{
              fontSize: 32,
              color: "#7A756C",
              fontFamily: instrument ? "Instrument Sans" : "system-ui, sans-serif",
              maxWidth: 900,
            }}
          >
            New Zealand car rental  -  Auckland and Hamilton
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 20,
            color: "#7A756C",
            fontFamily: instrument ? "Instrument Sans" : "system-ui, sans-serif",
            borderTop: "1px solid #D6D2C7",
            paddingTop: 24,
          }}
        >
          <span>{business.email || "rentzi.co.nz"}</span>
          <span>{business.phone || "Auckland - Hamilton"}</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fonts.length > 0 ? fonts : undefined,
    },
  );
}

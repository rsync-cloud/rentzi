export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";

const CITIES = {
  Auckland: { lat: -36.8485, lon: 174.7633 },
  Hamilton: { lat: -37.787, lon: 175.2793 },
} as const;

export async function GET() {
  try {
    const entries = await Promise.all(
      Object.entries(CITIES).map(async ([city, { lat, lon }]) => {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Pacific%2FAuckland`,
          { next: { revalidate: 900 } },
        );
        if (!res.ok) return null;
        const json = (await res.json()) as { current?: { temperature_2m?: number; weather_code?: number } };
        const temp = json?.current?.temperature_2m;
        const code = json?.current?.weather_code;
        if (typeof temp === "number" && typeof code === "number") {
          return [city, { temp: Math.round(temp), code }] as const;
        }
        return null;
      }),
    );

    const data: Record<string, { temp: number; code: number }> = {};
    for (const item of entries) {
      if (item) data[item[0]] = item[1];
    }

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
      },
    });
  } catch {
    return NextResponse.json({}, { status: 200 });
  }
}

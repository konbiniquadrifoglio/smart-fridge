import { NextRequest, NextResponse } from "next/server";
import { buildConcierge } from "@/lib/concierge";
import { sessionRefreshToken } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 30; // Google・Routes・Places・Gemini を順に呼ぶため（Vercel Hobbyの既定10秒では不足しうる）

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return NextResponse.json({ error: "lat/lng required" }, { status: 400 });
  try {
    const data = await buildConcierge({ coords: { lat, lng }, refreshToken: await sessionRefreshToken() });
    return NextResponse.json({ ...data, connected: !!(await sessionRefreshToken()) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "failed to build concierge data" }, { status: 500 });
  }
}

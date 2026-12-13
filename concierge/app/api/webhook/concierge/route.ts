import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildConcierge } from "@/lib/concierge";
import { cfg } from "@/lib/env";
import { hhmm, minutesBetween } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 30; // Google・Routes・Places・Gemini を順に呼ぶため（Vercel Hobbyの既定10秒では不足しうる）

const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * iPhoneショートカット（オートメーション）から叩く先回り通知用API
 * POST { "lat": 35.75, "lng": 139.63, "secret": "..." } → 通知用テキストを含むJSON
 */
export async function POST(req: NextRequest) {
  const c = cfg();
  const b = (await req.json().catch(() => ({}))) as { lat?: number; lng?: number; secret?: string };
  if (!c.webhookSecret || typeof b.secret !== "string" || !safeEq(b.secret, c.webhookSecret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const lat = Number(b.lat), lng = Number(b.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "lat/lng required" }, { status: 400 });
  }
  try {
    const d = await buildConcierge({ coords: { lat, lng }, refreshToken: c.googleRefreshToken || undefined });
    const now = new Date(d.now);
    const next = d.agenda.find((a) => a.event.id === d.focusEventId) ?? d.agenda.find((a) => +new Date(a.event.end) > +now);
    const leave = d.advice.leaveAt;
    const min = leave ? minutesBetween(now, leave) : undefined;
    const title = leave
      ? min! > 0 ? `${hhmm(leave)}（あと${min}分）に出発` : "今すぐ出発してください！"
      : next ? `次の予定 ${hhmm(next.event.start)} ${next.event.title}` : "今日の予定はありません";
    const lines = [
      d.advice.body,
      next?.exit ? `出口: ${next.exit.headline}${next.exit.carHint ? `／${next.exit.carHint}` : ""}` : "",
      ...(next?.mailNotes ?? []).map((n) => `✉ ${n}`),
      d.shopping.length ? `🛒 買い物: ${d.shopping.map((s) => s.name).join("、")}${d.shoppingHint ? `（${d.shoppingHint.replace(/^※/, "")}）` : ""}` : "",
    ].filter(Boolean);
    return NextResponse.json({
      ok: true,
      mode: d.sources.calendar === "live" ? "live" : "demo",
      generatedAt: now.toISOString(),
      area: d.area,
      title,
      body: lines.join("\n"),
      leaveAt: leave ?? null,
      minutesLeft: min ?? null,
      nextEvent: next ? { title: next.event.title, start: next.event.start, location: next.event.location ?? null } : null,
      route: next?.route?.lineSummary ?? null,
      exit: next?.exit?.headline ?? null,
      shopping: d.shopping.map((s) => s.name),
      spots: d.spots.slice(0, 4).map((s) => ({ name: s.name, url: s.url ?? null, action: s.urlLabel })),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}

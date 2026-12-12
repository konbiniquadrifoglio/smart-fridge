import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

import { GEMINI_MODELS, geminiUrl, geminiBody, geminiText } from "@/lib/gemini";
import { PROMPT, pairPrompt, sanitizeItems } from "@/lib/prompt";

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "no_key" }, { status: 503 });

  let images: string[] = [];
  let mode = "multi";
  let today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  try {
    const body = await req.json();
    images = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
    if (body.mode === "pair") mode = "pair";
    if (typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today)) today = body.today;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (!images.some((i) => /^data:image\//.test(i))) return NextResponse.json({ error: "no_image" }, { status: 400 });

  const payload = JSON.stringify(geminiBody(mode === "pair" ? pairPrompt(today, images.length >= 2) : PROMPT, images).body);
  let res!: Response;
  for (const model of GEMINI_MODELS) {
    res = await fetch(geminiUrl(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: payload,
    });
    if (res.status !== 404) break;
  }
  if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });

  try {
    const j = await res.json();
    const arr = JSON.parse(geminiText(j));
    const items = sanitizeItems(arr, today);
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "parse" }, { status: 502 });
  }
}

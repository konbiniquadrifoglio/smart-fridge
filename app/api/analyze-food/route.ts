import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

import { CATEGORY_LIST as CATEGORIES, STORAGE_LIST as STORAGES, PROMPT, pairPrompt, sanitizeItems } from "@/lib/prompt";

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
  const parts: unknown[] = [{ text: mode === "pair" ? pairPrompt(today, images.length >= 2) : PROMPT }];
  for (const img of images) {
    const m = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(img);
    if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  }
  if (parts.length === 1) return NextResponse.json({ error: "no_image" }, { status: 400 });

  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING" },
              category: { type: "STRING", enum: CATEGORIES },
              storage: { type: "STRING", enum: STORAGES },
              daysUntilExpiry: { type: "INTEGER" },
              expiryYear: { type: "INTEGER" },
              expiryMonth: { type: "INTEGER" },
              expiryDay: { type: "INTEGER" },
            },
            required: ["name", "category", "storage", "daysUntilExpiry"],
          },
        },
      },
    }),
  });
  if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });

  try {
    const j = await res.json();
    const text: string = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "[]";
    const arr = JSON.parse(text);
    const items = sanitizeItems(arr, today);
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "parse" }, { status: 502 });
  }
}

import { GEMINI_URL, geminiBody, geminiText } from "./gemini";
import { getConfig } from "./config";
import { PROMPT, pairPrompt, sanitizeItems, type AnalyzeMode } from "./prompt";
import type { AnalyzeResult } from "./analyze";

/** サーバーなし版: 設定したGeminiキーで、ブラウザから直接解析する */
export async function analyzeImages(images: string[], mode: AnalyzeMode, today: string): Promise<AnalyzeResult> {
  const key = getConfig().geminiKey;
  if (!key) return { ok: false, reason: "unavailable" };
  try {
    const { body, imageCount } = geminiBody(mode === "pair" ? pairPrompt(today, images.length >= 2) : PROMPT, images);
    if (!imageCount) return { ok: false, reason: "error" };
    const res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { ok: false, reason: res.status === 400 || res.status === 403 ? "unavailable" : "error" };
    return { ok: true, items: sanitizeItems(JSON.parse(geminiText(await res.json())), today) };
  } catch {
    return { ok: false, reason: "error" };
  }
}

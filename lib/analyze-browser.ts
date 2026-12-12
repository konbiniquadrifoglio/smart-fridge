import { GEMINI_MODELS, geminiUrl, geminiBody, geminiText } from "./gemini";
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
    let res!: Response;
    const tried: string[] = [];
    // 404(使えないモデル)・503/429(混雑)なら、別モデルへ。それでもだめなら少し待ってもう一巡
    outer: for (let round = 0; round < 3; round++) {
      if (round) await new Promise((r) => setTimeout(r, 2500 * round));
      for (const model of GEMINI_MODELS) {
        res = await fetch(geminiUrl(model), {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify(body),
        });
        if (![404, 429, 500, 503].includes(res.status)) break outer;
        tried.push(`${model}:${res.status}`);
      }
    }
    if (!res.ok) {
      let msg = "";
      try { msg = ((await res.json())?.error?.message || "").slice(0, 120); } catch {}
      return { ok: false, reason: "error", detail: `v3 ${res.status} ${msg} [${tried.join(",")}]`.trim() };
    }
    return { ok: true, items: sanitizeItems(JSON.parse(geminiText(await res.json())), today) };
  } catch (e) {
    return { ok: false, reason: "error", detail: String((e as Error)?.message || e).slice(0, 120) };
  }
}

import type { AnalyzeMode } from "./prompt";
import type { DraftFood } from "./types";

export type AnalyzedItem = Omit<DraftFood, "key">;
export type AnalyzeResult = { ok: true; items: AnalyzedItem[] } | { ok: false; reason: "unavailable" | "error"; detail?: string };

/**
 * 写真(dataURL)から食材を認識する。標準実装は /api/analyze-food（Gemini）を呼ぶ。
 * mode "multi": 写っている食材すべて / "pair": 1枚目=商品、2枚目=賞味期限の表示
 */
export async function analyzeImages(images: string[], mode: AnalyzeMode, today: string): Promise<AnalyzeResult> {
  try {
    const res = await fetch("/api/analyze-food", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images, mode, today }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(json.items)) return { ok: true, items: json.items };
    return { ok: false, reason: res.status === 503 ? "unavailable" : "error" };
  } catch {
    return { ok: false, reason: "error" };
  }
}

import type { DraftFood } from "./types";

export type AnalyzedItem = Omit<DraftFood, "key">;
export type AnalyzeResult = { ok: true; items: AnalyzedItem[] } | { ok: false; reason: "unavailable" | "error" };

/** 写真(dataURL)から食材を認識する。標準実装は /api/analyze-food（Gemini）を呼ぶ */
export async function analyzeImages(images: string[]): Promise<AnalyzeResult> {
  try {
    const res = await fetch("/api/analyze-food", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(json.items)) return { ok: true, items: json.items };
    return { ok: false, reason: res.status === 503 ? "unavailable" : "error" };
  } catch {
    return { ok: false, reason: "error" };
  }
}

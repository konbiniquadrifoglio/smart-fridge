import { PROMPT, sanitizeItems } from "./prompt";
import type { AnalyzeResult } from "./analyze";

function toBlob(dataUrl: string) {
  const [head, body] = dataUrl.split(",");
  const mime = /data:(.*?);/.exec(head)?.[1] ?? "image/jpeg";
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** アーティファクト版: ページに用意された Claude の画像認識(sample)を使う */
export async function analyzeImages(images: string[]): Promise<AnalyzeResult> {
  try {
    const sample = await (window as any).claude?.use?.("sample");
    if (!sample) return { ok: false, reason: "unavailable" };
    const limits = await sample.limits?.();
    if (!limits?.images) return { ok: false, reason: "unavailable" };
    const out = await sample.json(PROMPT, { images: images.map(toBlob), modelTier: "default" });
    return { ok: true, items: sanitizeItems(out) };
  } catch (e: any) {
    return { ok: false, reason: e?.code === "not_granted" ? "unavailable" : "error" };
  }
}

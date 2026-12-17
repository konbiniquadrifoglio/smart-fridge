import { NextResponse } from "next/server";
import { analyze } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/heic", "image/heif"];
const MAX_BYTES = 4 * 1024 * 1024; // Vercel等の本文上限を考慮

/** 受け取ったテキスト/画像/PDFを解析して構造化JSONを返す。ファイルは保存せず、メモリ上で処理するのみ。 */
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const text = String(form.get("text") ?? "");
    const hint = String(form.get("source") ?? "");
    const file = form.get("file");

    let filePart: { mimeType: string; base64: string } | undefined;
    if (file instanceof File && file.size > 0) {
      if (!ALLOWED.includes(file.type)) {
        return NextResponse.json({ error: "対応形式は PDF / PNG / JPEG / WebP / HEIC です" }, { status: 400 });
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json({ error: "ファイルが大きすぎます（4MBまで）" }, { status: 413 });
      }
      filePart = { mimeType: file.type, base64: Buffer.from(await file.arrayBuffer()).toString("base64") };
    }
    if (!text.trim() && !filePart) {
      return NextResponse.json({ error: "テキストか画像/PDFを入力してください" }, { status: 400 });
    }
    const result = await analyze({ text, file: filePart, sourceHint: hint || undefined });
    return NextResponse.json({ result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "解析に失敗しました";
    const status = /GEMINI_API_KEY/.test(msg) ? 503 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

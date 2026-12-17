"use client";
import { useRef, useState } from "react";
import { FileText, ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { DEMO, mockAnalyze } from "@/lib/demo";
import type { AnalyzeResult, Source } from "@/lib/types";

/** 大きな写真は縮小してアップロード（通信量・サーバー上限対策）。PDFはそのまま。 */
async function shrinkImage(file: File, maxEdge = 1600): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/heic" || file.type === "image/heif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "upload.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function AiImport({ onResult }: { onResult: (r: AnalyzeResult, fallbackSource: Source) => void }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const canRun = (text.trim() || file) && !busy;

  async function run() {
    setBusy(true);
    setErr(null);
    try {
      if (DEMO) {
        const r = await mockAnalyze(text, file);
        onResult(r, file ? (file.type === "application/pdf" ? "PDF" : "LINE") : "LINE");
        setText("");
        setFile(null);
        return;
      }
      const fd = new FormData();
      if (text.trim()) fd.append("text", text);
      if (file) fd.append("file", await shrinkImage(file));
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `解析に失敗しました (${res.status})`);
      const fallback: Source = file ? (file.type === "application/pdf" ? "PDF" : "LINE") : "LINE";
      onResult(json.result as AnalyzeResult, fallback);
      setText("");
      setFile(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "解析に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
      <div className="flex items-center gap-2 text-sm font-bold text-indigo-700">
        <Sparkles className="h-4 w-4" />AIで取り込む{DEMO && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-700">デモ：擬似解析</span>}
      </div>
      <p className="text-xs text-slate-500">LINE・メール・SMSの文面を貼り付けるか、スクショ/PDFを選ぶと項目を自動入力します。元ファイルは保存されません。</p>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="ここに依頼文を貼り付け" className="min-h-[110px] bg-white" />

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      {file ? (
        <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          {file.type === "application/pdf" ? <FileText className="h-4 w-4 text-indigo-600" /> : <ImagePlus className="h-4 w-4 text-indigo-600" />}
          <span className="flex-1 truncate">{file.name}</span>
          <button type="button" onClick={() => setFile(null)} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100" aria-label="ファイルを外す">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <Button type="button" variant="outline" className="w-full" onClick={() => inputRef.current?.click()}>
          <ImagePlus className="h-4 w-4" />スクショ / PDF を選ぶ
        </Button>
      )}

      {err && <p className="rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-red-700">{err}</p>}
      <Button type="button" className="w-full" disabled={!canRun} onClick={run}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {busy ? "解析中…" : "解析して入力欄に反映"}
      </Button>
    </section>
  );
}

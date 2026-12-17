"use client";
import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Database, Download, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DEMO } from "@/lib/demo";
import { listDispatches, resetDemo, listWorkers, storageMode } from "@/lib/db";

export default function SettingsPage() {
  const [ai, setAi] = useState<{ aiReady: boolean; model: string } | null>(null);

  useEffect(() => {
    if (DEMO) return;
    fetch("/api/health").then((r) => r.json()).then(setAi).catch(() => setAi(null));
  }, []);

  async function exportJson() {
    const data = { exported_at: new Date().toISOString(), workers: await listWorkers(), dispatches: await listDispatches() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `dispatch-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const Row = ({ ok, icon, title, children }: { ok: boolean; icon: React.ReactNode; title: string; children: React.ReactNode }) => (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
        {icon}{title}
        {ok ? <CheckCircle2 className="ml-auto h-5 w-5 text-emerald-600" /> : <TriangleAlert className="ml-auto h-5 w-5 text-amber-500" />}
      </div>
      <div className="mt-2 text-sm leading-relaxed text-slate-500">{children}</div>
    </Card>
  );

  return (
    <>
      <PageHeader title="設定" />
      <main className="space-y-3 px-4 py-4">
        <Row ok={storageMode === "supabase"} icon={<Database className="h-4 w-4 text-indigo-600" />} title="データ保存先">
          {storageMode === "supabase" ? (
            <>Supabase に保存されています。</>
          ) : (
            <>
              <b className="text-amber-700">お試しモード</b>：このブラウザ内にだけ保存されます。複数端末で共有するには <code className="rounded bg-slate-100 px-1">.env.local</code> に
              Supabase の URL / anon キーを設定し、<code className="rounded bg-slate-100 px-1">supabase/schema.sql</code> を実行してください。
            </>
          )}
        </Row>
        <Row ok={DEMO || Boolean(ai?.aiReady)} icon={<Bot className="h-4 w-4 text-indigo-600" />} title="AI解析 (Gemini)">
          {DEMO ? (
            <>デモ版は<b>擬似解析</b>で動作します（本番では Gemini が写真・PDF・文面から高精度に抽出します）。</>
          ) : ai === null ? (
            "確認中…"
          ) : ai.aiReady ? (
            <>有効です。使用モデル：<code className="rounded bg-slate-100 px-1">{ai.model}</code></>
          ) : (
            <>
              <code className="rounded bg-slate-100 px-1">GEMINI_API_KEY</code> が未設定です。未設定でも手動入力で全機能を使えます。
            </>
          )}
        </Row>
        {DEMO && (
          <Card className="border-amber-200 bg-amber-50 p-4">
            <div className="text-sm font-bold text-amber-800">DEMO版</div>
            <p className="mt-1 text-sm text-amber-700">サンプルデータで動作中です。操作したデータを初期状態に戻せます。</p>
            <Button variant="outline" className="mt-3 w-full" onClick={() => confirm("サンプルデータを初期状態に戻しますか？") && resetDemo()}>サンプルデータをリセット</Button>
          </Card>
        )}
        <Card className="p-4">
          <div className="text-sm font-bold text-slate-900">バックアップ</div>
          <p className="mt-1 text-sm text-slate-500">職人と手配案件をJSONで書き出します。</p>
          <Button variant="outline" className="mt-3 w-full" onClick={exportJson}>
            <Download className="h-4 w-4" />JSONを書き出す
          </Button>
        </Card>
        <p className="px-1 pt-2 text-xs leading-relaxed text-slate-400">
          取り込んだ画像・PDFは解析のため一時的にAIへ送信するだけで、アプリ側には保存しません（解析結果のテキストのみ保存）。
          iPhoneでは Safari の共有ボタン →「ホーム画面に追加」でフルスクリーン起動できます。
        </p>
      </main>
    </>
  );
}

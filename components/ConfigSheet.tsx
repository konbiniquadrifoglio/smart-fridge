"use client";
import { useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { getConfig, importFromText, saveConfig, shareLink, type Config } from "@/lib/config";
import { SCHEMA_SQL } from "@/lib/schemaSql";

/** 共有（Supabase）とAI読み取り（Gemini）の設定。キーはこの端末にだけ保存される */
export default function ConfigSheet({ onClose }: { onClose: () => void }) {
  const [c, setC] = useState<Config>(() => getConfig());
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  const [paste, setPaste] = useState("");

  const set = (k: keyof Config, v: string) => setC((x) => ({ ...x, [k]: v }));
  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2500);
    } catch {
      setMsg("コピーできませんでした。長押しで選んでコピーしてください。");
    }
  };

  const test = async () => {
    setMsg("確認中…");
    try {
      const url = c.supabaseUrl.trim().replace(/\/+$/, "");
      const key = c.supabaseKey.trim();
      // 旧形式(eyJ...のJWT)はBearerも付ける。新形式(sb_publishable_...)はapikeyだけ
      const r = await fetch(`${url}/rest/v1/members?select=id&limit=1`, {
        headers: key.startsWith("eyJ") ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key },
      });
      setMsg(
        r.ok
          ? "つながりました"
          : r.status === 404
          ? "テーブルがありません。下の「SQLをコピー」をSupabaseのSQL Editorで実行してください"
          : `つながりません（${r.status}）。URLとキーを確認してください`
      );
    } catch {
      setMsg("通信できません。URLを確認してください");
    }
  };

  const save = () => {
    saveConfig(c);
    location.reload();
  };

  const input = "field mt-1 h-12 w-full px-3 text-base";
  return (
    <div className="fixed inset-0 z-[65] flex items-end bg-black/40" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="anim-up mx-auto flex max-h-[92%] w-full max-w-md flex-col rounded-t-[22px] bg-white pb-safe">
        <div className="mx-auto mt-2 h-1.5 w-11 rounded-full bg-gold/50" />
        <div className="flex items-center justify-between px-5 pt-3">
          <h2 className="text-xl tracking-wide">共有・AIの設定</h2>
          <button onClick={onClose} aria-label="閉じる" className="grid h-11 w-11 place-items-center rounded-full bg-stone-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mx-5 border-b border-gold/40" />

        <div className="overflow-y-auto px-5 pb-5 pt-3">
          <div className="rounded-xl border border-gold/40 bg-cream p-3">
            <p className="text-base">家族から「家族用リンク」をもらった人は、ここに貼り付けます</p>
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder="https://…#cfg=… を貼り付け"
              rows={2}
              className="field mt-2 w-full px-3 py-2 text-sm"
            />
            <button
              onClick={() => {
                if (importFromText(paste)) location.reload();
                else setMsg("リンクを読み込めませんでした。リンク全体をコピーして貼り付けてください。");
              }}
              disabled={!paste.trim()}
              className="btn-primary mt-2 h-12 w-full text-base"
            >
              取り込む
            </button>
          </div>
          <h3 className="sec-title mt-4 text-base">① 家族と共有（Supabase・無料）</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm font-normal text-stone-600">
            <li>supabase.com で無料のプロジェクトを作る</li>
            <li>SQL Editor を開き、下の「SQLをコピー」を貼って実行</li>
            <li>Project Settings → API の「Project URL」と「anon public」キーを下に入力</li>
          </ol>
          <button onClick={() => copy("sql", SCHEMA_SQL)} className="btn-outline mt-3 h-12 w-full text-base">
            {copied === "sql" ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            {copied === "sql" ? "コピーしました" : "SQLをコピー"}
          </button>
          <label className="mt-3 block text-sm font-normal text-stone-600">
            Project URL
            <input value={c.supabaseUrl} onChange={(e) => set("supabaseUrl", e.target.value)} placeholder="https://xxxx.supabase.co" inputMode="url" autoCapitalize="none" className={input} />
          </label>
          <label className="mt-2 block text-sm font-normal text-stone-600">
            anon public キー
            <input value={c.supabaseKey} onChange={(e) => set("supabaseKey", e.target.value)} placeholder="eyJ..." autoCapitalize="none" className={input} />
          </label>

          <h3 className="sec-title mt-6 text-base">② 写真のAI読み取り（Gemini）</h3>
          <p className="mt-2 text-sm font-normal text-stone-600">
            Google AI Studio（aistudio.google.com）で無料のAPIキーを作って入力します。キーはこの端末だけに保存されます。
          </p>
          <label className="mt-2 block text-sm font-normal text-stone-600">
            Gemini APIキー
            <input value={c.geminiKey} onChange={(e) => set("geminiKey", e.target.value)} placeholder="AIza..." autoCapitalize="none" className={input} />
          </label>

          {msg && <p className="mt-4 rounded-lg bg-leaf-50 px-3 py-2 text-sm">{msg}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={test} disabled={!c.supabaseUrl || !c.supabaseKey} className="btn-outline h-14 text-base">
              接続テスト
            </button>
            <button onClick={save} className="btn-primary h-14 text-base">
              保存する
            </button>
          </div>

          <button
            onClick={() => copy("link", shareLink({ ...c, supabaseUrl: c.supabaseUrl.trim(), supabaseKey: c.supabaseKey.trim() }))}
            disabled={!c.supabaseUrl || !c.supabaseKey}
            className="btn-outline mt-3 h-14 w-full text-base"
          >
            {copied === "link" ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            {copied === "link" ? "コピーしました" : "家族用リンクをコピー"}
          </button>
          <p className="mt-2 text-xs font-normal leading-relaxed text-stone-500">
            家族用リンクには上の設定（Geminiキーを入れていればそれも）が含まれます。家族のLINEなどにだけ送り、他の人には共有しないでください。リンクを開くと設定が自動で入ります。
          </p>
        </div>
      </div>
    </div>
  );
}

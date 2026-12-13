"use client";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { useConcierge } from "@/components/ConciergeProvider";
import { Card, SourceBadge } from "@/components/ui";

const LABELS: [keyof import("@/lib/types").Sources, string][] = [
  ["calendar", "Googleカレンダー"],
  ["gmail", "Gmail"],
  ["routes", "Routes API（乗換・出発リミット）"],
  ["places", "Places API（周辺スポット・予約）"],
  ["ai", "Gemini（先回りアドバイス・出口推論）"],
  ["shopping", "Supabase 買い物リスト"],
  ["weather", "天気（降水確率）"],
];

export default function Settings() {
  const { data } = useConcierge();
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState<string>("");
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("connected")) setMsg("Googleアカウントを接続しました。");
    if (p.get("error")) setMsg(`接続に失敗しました（${p.get("error")}）。SETUP.md の OAuth 設定を確認してください。`);
  }, []);
  const connected = !!data?.connected;
  return (
    <>
      <Header />
      <main className="space-y-4 px-4 py-4">
        {msg && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{msg}</p>}
        <Card title="Googleアカウント">
          <p className="mb-3 text-[13px] text-slate-600">
            {connected ? "カレンダーとGmailを読み取り専用で接続中です。" : "未接続のためデモデータを表示しています。接続するとあなたの予定・メールで動きます。"}
          </p>
          {connected ? (
            <form action="/api/auth/logout" method="post">
              <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">接続を解除</button>
            </form>
          ) : (
            <a href="/api/auth/google" className="inline-block rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white">Googleで接続（calendar / gmail 読み取り）</a>
          )}
          {connected && (
            <div className="mt-4">
              <button
                className="text-[13px] text-brand-600 underline"
                onClick={async () => {
                  const r = await fetch("/api/auth/token");
                  setToken(r.ok ? ((await r.json()) as { refresh_token: string }).refresh_token : "取得できませんでした");
                }}
              >
                iPhoneショートカット用: Webhook用トークンを表示
              </button>
              {token && <textarea readOnly value={token} className="mt-2 h-20 w-full rounded-lg border border-slate-200 p-2 font-mono text-[11px]" onFocus={(e) => e.currentTarget.select()} />}
              {token && <p className="mt-1 text-[11px] text-red-500">他人に見せないでください。環境変数 GOOGLE_REFRESH_TOKEN に設定します。</p>}
            </div>
          )}
        </Card>
        <Card title="データソースの状態">
          <ul className="divide-y divide-slate-100">
            {LABELS.map(([k, l]) => (
              <li key={k} className="flex items-center justify-between py-2 text-[13.5px]">
                <span>{l}</span>
                {data ? <SourceBadge s={data.sources[k]} /> : <span className="text-slate-300">…</span>}
              </li>
            ))}
          </ul>
          {data?.stats && data.sources.calendar === "live" && <p className="mt-3 text-[12px] text-slate-500">読み取り: カレンダー{data.stats.calendars}件 / 今日の予定{data.stats.events}件 / メール{data.stats.mails}件</p>}
          <p className="mt-3 text-[11.5px] leading-relaxed text-slate-400">DEMO = 固定のサンプル / LIVE = 実データ / 未接続 = 環境変数が未設定か取得失敗。詳細は SETUP.md を参照。</p>
        </Card>
        <Card title="ホーム画面に追加（PWA）">
          <p className="text-[13px] leading-relaxed text-slate-600">iPhoneのSafariで開き、共有ボタン →「ホーム画面に追加」でアプリのように起動できます。位置情報は「Appの使用中のみ許可」にしてください。</p>
        </Card>
      </main>
    </>
  );
}

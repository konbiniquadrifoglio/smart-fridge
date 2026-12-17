# 現場手配マネージャー

建築現場の手配漏れを防ぐモバイルファーストPWA。Next.js (App Router) + TypeScript + Tailwind + Supabase + Gemini。

## 起動
```bash
cd dispatch-manager
npm install
cp .env.example .env.local   # 必要に応じて編集
npm run dev                  # http://localhost:3200
```
- Supabase 未設定 → ブラウザの localStorage で動作（お試しモード）
- `GEMINI_API_KEY` 未設定 → AI取り込みは無効、手動入力は全機能OK

## Supabase
SQL Editor で `supabase/schema.sql` を実行（`workers` / `dispatches`、RLS、updated_at トリガー）。
RLS は anon に全権を許可しているため、URL と anon キーを知る人は誰でも読み書きできます。公開運用時は Supabase Auth に強化してください。

## 環境変数
`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `GEMINI_API_KEY` / `GEMINI_MODEL`（既定 `gemini-2.5-flash-lite`）

## 構成
- 画面: 手配ボード `/`、カレンダー `/calendar`、職人一覧 `/workers`、設定 `/settings`、案件登録・編集 `/dispatches/new|[id]`
- `app/api/analyze`: テキスト/画像/PDFをGeminiで構造化（ファイルは保存せずメモリ上のみ。4MB上限、画像はクライアントで縮小）
- `lib/db.ts`: Supabase / localStorage 切替のデータ層
- PWA: `public/manifest.json` + アイコン（`npm run gen:icons` で `icon.svg` から再生成）。iPhoneはSafariの共有→「ホーム画面に追加」

## デモ版
キー不要で全画面を試せるモードです（サンプルの職人4名・案件7件を自動投入、AI取り込みは端末内の擬似解析、データはブラウザ内のみ、設定画面からリセット可）。
```bash
npm run dev:demo      # 開発サーバー
npm run build:demo && NEXT_PUBLIC_DEMO=1 npm start   # 本番ビルドで確認
```
ホスティングする場合は、ビルド時に `NEXT_PUBLIC_DEMO=1` を設定してください（Supabase の環境変数が設定されていてもデモ中は無視されます）。

## 静的デモ（URLを開くだけ・サーバー不要）
`npm run build:static` で `../docs/dispatch/index.html`（1枚HTML＋PWAアイコン）を生成します。
GitHub Pages（Settings → Pages → `main` の `/docs`）で `https://<ユーザー名>.github.io/smart-fridge/dispatch/` として公開でき、
`npm run build:artifact` はClaudeアーティファクト用（メモリ上ルーター、localStorage不可でも動作）。
iPhone では共有 →「ホーム画面に追加」でフルスクリーン起動できます。デモモード（サンプルデータ＋擬似AI）で動作します。

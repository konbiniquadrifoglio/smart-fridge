# みんなの冷蔵庫（スマート冷蔵庫＆共有買い物リスト）

Next.js (App Router) + Tailwind + Supabase。PWA対応。

## 起動
```bash
npm install
npm run dev
```
環境変数が未設定でも **localStorageモード** で全機能が動きます（サンプルデータ入り）。

## Supabase に接続する
1. Supabase でプロジェクトを作成し、SQL Editor で `supabase/schema.sql` を実行
   （テーブル `members` / `inventory_items` / `shopping_items` / `activity_logs`、RLS、Realtime設定を一括作成）
2. `.env.local` を作成（`.env.example` を参照）
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   GEMINI_API_KEY=...        # 写真のAI解析用（任意）
   ```
3. 再起動。2つの端末/タブで開き、片方で買い物にチェックするともう片方に即通知が出ます。

### 仕組み
- `lib/store.tsx` が状態を持ち、変更のたびに `lib/remote.ts` が前後の差分だけをSupabaseへ送信します。
- Realtime（4テーブルを購読）で変更を受けたら再取得し、他の人の購入ログを通知バナーに出します。
- 現在の利用者（誰として使うか）は各端末の localStorage にのみ保存されます。

### セキュリティ上の注意
ログイン不要のため、RLSは anon キーに全権を許可しています。URL と anon キーを知る人は誰でも読み書きできるので、
家族内利用向けです。公開運用するなら Supabase Auth（匿名サインイン）＋ `household_id` によるポリシーに強化してください。

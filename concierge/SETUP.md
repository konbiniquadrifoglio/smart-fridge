# AIコンシェルジュ セットアップ

現在地・Googleカレンダー・Gmail・Supabase買い物リストを統合する先回りコンシェルジュ（Next.js + PWA）。
**環境変数が未設定でもデモモードで動きます**（モックアップと同じ「13:10時点・14:00丸の内」のシナリオ）。

```bash
cd concierge
npm install
cp .env.example .env.local   # 必要な値を埋める（空でもデモ動作）
npm run dev                  # http://localhost:3100
```

画面右上の `DEMO / LIVE / 未接続` バッジ、または「設定」タブで各連携の状態を確認できます。
デモの仮想時刻は `DEMO_NOW=13:10` で変更できます。

## 1. Google Cloud Console
1. プロジェクトを作成（または既存を選択）
2. 「APIとサービス → ライブラリ」で次を**有効化**
   - Google Calendar API
   - Gmail API
   - Routes API
   - Places API (New)
   - Geocoding API（現在地のエリア名用）
3. **OAuth同意画面**: 外部/テスト、スコープに `calendar.readonly` と `gmail.readonly` を追加。テストユーザーに自分のGmailを登録。
4. **認証情報 → OAuthクライアントID（ウェブアプリ）** を作成
   - 承認済みリダイレクトURI: `http://localhost:3100/api/auth/callback` と、本番URL `https://<あなたのドメイン>/api/auth/callback`
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` に設定
5. **APIキー**を作成（Routes / Places / Geocoding のみに制限）→ `GOOGLE_MAPS_API_KEY`
   サーバー専用です。`NEXT_PUBLIC_` を付けないでください。
6. アプリの「設定」→「Googleで接続」。（テスト公開中はリフレッシュトークンが7日で失効するため、長く使うなら同意画面を「本番」に）

### カレンダー／Gmail連携の仕様
- **カレンダー**: 「表示中」の全カレンダー（最大6件）の当日(JST 0:00〜23:59)の予定を統合。辞退した予定・キャンセル済みは除外。Meetリンクのみ／URLだけの場所はオンライン扱いで経路計算しない。
- **Gmail**: 直近48時間の受信トレイ（プロモ・SNS除外）から最大25件を本文つきで読み、予定との関連度（予定名・場所・送信者名の一致、入館/QR/受付/チケット等のキーワード）で**上位15件**に絞る。返信の引用部分は除去。
- **メール要点**: Geminiが抽出。Geminiが無い/空のときは、関連メールから「QR・入館・受付」などを含む文をルールベースで抜き出す。
- スコープは読み取り専用の `calendar.readonly` / `gmail.readonly` のみ。メール本文は保存せず、そのリクエスト内でのみ使用（Gemini利用時は本文冒頭500字が Gemini API に送られます）。
- 結合テスト: `npm run test:live`（Google各APIをモックして上記の挙動を検証。キー・通信不要）。

### おでかけプラン（デモ）と実データ
- Googleに接続していない間は、固定シナリオ（光が丘⇄大門）の「おでかけプラン」で動きます。固定ピン・帰宅の希望時刻・コンシェルジュへの相談・スポット追加で、帰りの電車と帰宅時刻を自動で組み直します。
- コンシェルジュの言葉の解釈と「観光地を検索」は、`GEMINI_API_KEY` があるとAIが解釈・提案し、無い場合は簡易解釈（「18時には帰りたい」「ランチを省略」など）になります。
- Googleカレンダーに接続すると、予定・メール・買い物・スポット・経路は実データの表示になり、固定・帰宅の希望・コンシェルジュ・スポット追加も実際の予定で動きます（`lib/livePlan.ts`）。
  - 📌固定した予定（初期値は全部固定）は動かさず、予定の隙間に遊び先を入れます。入らなければ「追加できません」と表示します。
  - 帰宅の希望に間に合わないときは、①遊び先の滞在を短縮 ②固定なしの予定を早めに切り上げる想定 ③遊び先を外す ④固定なしの予定を見送る想定、の順に調整します。Googleカレンダー自体は書き換えません。
  - 予定どうしの移動時間は含みません（経路が出るのは、いまの場所から次の予定までです）。帰宅は「最後の予定の終了＋家までの所要（目安）」で計算します。
- 計画ロジックのテスト: `npm run test:plan`（デモ）/ `npm run test:live-plan`（実カレンダー）。

## 2. Gemini
Google AI Studio でAPIキーを作成 → `GEMINI_API_KEY`（モデルは `GEMINI_MODEL`、既定 `gemini-2.5-flash`）。
最短出口・乗車位置はAIの**推定**です。確信がない場合は表示しない設計ですが、現地の案内表示を優先してください。

## 3. Supabase（既存の冷蔵庫アプリと同じプロジェクト）
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` は冷蔵庫アプリと同じ値。
- 既存スキーマ（`supabase/schema.sql`）の `shopping_items` を使用：未購入 = `done = false`、チェック時に `done=true, bought_at, bought_by` を更新。
- テーブル名が違う場合は `SHOPPING_TABLE`、カラム名が違う場合は `lib/shopping.ts` を調整。
- RLSは既存アプリ同様 anon に許可されている前提。厳格化する場合のみ `SUPABASE_SERVICE_ROLE_KEY`（サーバー専用）を使用。

## 4. iPhoneショートカット連携（`/api/webhook/concierge`）
1. `WEBHOOK_SECRET` に長いランダム文字列を設定
2. 「設定」→ Google接続後に **Webhook用トークンを表示** → `GOOGLE_REFRESH_TOKEN` に設定（Webhookはブラウザのcookieを持たないため）
3. ショートカットアプリ → オートメーション（例: 「出発前の時刻」「到着/出発」「毎朝」）で次を作成
   1. 「現在地を取得」
   2. 「URLの内容を取得」: POST / JSON
      ```json
      { "lat": <現在地の緯度>, "lng": <現在地の経度>, "secret": "<WEBHOOK_SECRET>" }
      ```
      URL: `https://<ドメイン>/api/webhook/concierge`
   3. 「辞書の値を取得」`title`、`body` → 「通知を表示」
```bash
curl -X POST https://<ドメイン>/api/webhook/concierge -H 'content-type: application/json' \
  -d '{"lat":35.7585,"lng":139.6313,"secret":"..."}'
```
レスポンス: `title, body, leaveAt, minutesLeft, nextEvent, route, exit, shopping, spots[]`。

## 5. PWA
`public/manifest.json` + `public/sw.js`。iPhoneのSafariで本番URL（HTTPS必須）を開き、共有 →「ホーム画面に追加」。位置情報は「Appの使用中のみ」を許可。

## 6. デプロイ上の注意
- Vercel等にデプロイし、`.env.example` の変数をすべて環境変数に登録（`APP_URL` は公開URL）。
- `GOOGLE_REFRESH_TOKEN` はWebhook専用で、Web画面の表示には使われません（画面はログインしたブラウザのcookie＝暗号化済みトークンのみ）。
- 買い物リストは家族共有のため、画面を知っていれば誰でも閲覧できます（既存アプリと同じ前提）。

## 構成
| パス | 役割 |
|---|---|
| `lib/concierge.ts` | 現在地・予定・メール・買い物・経路・スポット・AIを統合 |
| `lib/routes.ts` | Routes API（TRANSIT, 到着時刻から出発リミット逆算） |
| `lib/places.ts` | Places API (New) 周辺検索・予約/公式URL・逆ジオコーディング |
| `lib/ai.ts` | Gemini：先回り文・出口・乗車位置・メール要点 |
| `lib/demo.ts` | Webhook・LIVE経路用のデモ固定データ |
| `lib/livePlan.ts` | 実カレンダー予定向けの固定・帰宅希望・再編成 |
| `lib/planner.ts` / `lib/scenario.ts` | おでかけプランの計算（固定ピン・帰宅希望・再編成）とデモシナリオ |
| `app/api/concierge/chat` / `app/api/spots/search` | コンシェルジュの言葉の解釈・観光地検索（Gemini） |
| `app/api/webhook/concierge` | ショートカット用エンドポイント |

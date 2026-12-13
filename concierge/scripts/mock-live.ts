/**
 * 本番(LIVE)経路の結合テスト: Google各API・Gemini等を fetch モックに差し替えて buildConcierge を通す。
 * 実行: npm run test:live   （実キー不要・外部通信なし）
 */
import assert from "node:assert/strict";
import { buildConcierge } from "../lib/concierge";

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
const at = (h: number, m = 0) => `${today}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+09:00`;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const calls: string[] = [];

// 実行時刻に依存しないよう、現在時刻を「今日の13:10(JST)」に固定
const RealDate = Date;
const FIXED = new RealDate(at(13, 10)).getTime();
class FakeDate extends RealDate {
  constructor(...a: any[]) { if (a.length === 0) super(FIXED); else super(...(a as [any])); }
  static now() { return FIXED; }
}
globalThis.Date = FakeDate as DateConstructor;

const mail = (id: string, subject: string, from: string, body: string, extra: object = {}) => ({
  id, snippet: body.slice(0, 40),
  payload: { mimeType: "multipart/alternative", headers: [{ name: "Subject", value: subject }, { name: "From", value: `"${from}" <a@example.com>` }, { name: "Date", value: new Date().toUTCString() }],
    parts: [{ mimeType: "text/plain", headers: [{ name: "Content-Type", value: 'text/plain; charset="UTF-8"' }], body: { data: b64(body) } }], ...extra },
});

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  calls.push(url.replace(/\?.*/, ""));
  if (url.includes("oauth2.googleapis.com/token")) return json({ access_token: "AT" });
  if (url.includes("calendarList")) return json({ items: [{ id: "primary", summary: "me", selected: true }, { id: "family", summary: "家族", selected: true }, { id: "hidden", selected: false }] });
  if (url.includes("/calendars/primary/events"))
    return json({ items: [
      { id: "e1", summary: "現場打合わせ", location: "千代田区丸の内2-4-1", description: "担当: 山田", start: { dateTime: at(14, 0) }, end: { dateTime: at(15, 0) } },
      { id: "e2", summary: "辞退した会議", start: { dateTime: at(14, 10) }, end: { dateTime: at(14, 20) }, attendees: [{ self: true, responseStatus: "declined" }] },
      { id: "e3", summary: "オンライン定例", location: "https://meet.google.com/abc", hangoutLink: "https://meet.google.com/abc", start: { dateTime: at(14, 40) }, end: { dateTime: at(15, 0) } },
      { id: "e4", summary: "誕生日", start: { date: today }, end: { date: today } },
    ] });
  if (url.includes("/calendars/family/events")) return json({ items: [{ id: "f1", summary: "家族の予定", start: { dateTime: at(14, 20) }, end: { dateTime: at(14, 50) } }] });
  if (url.includes("gmail/v1/users/me/messages?"))
    return json({ messages: [{ id: "m1" }, { id: "m2" }, { id: "m3" }] });
  if (url.includes("/messages/m1")) return json(mail("m1", "【ご案内】現場打合わせ 入館について", "山田", "お世話になっております。\n当日は1F総合受付でQRコードを提示してください。\n> 過去の引用はここ\nよろしくお願いします。"));
  if (url.includes("/messages/m2")) return json(mail("m2", "セールのお知らせ", "ショップ", "今週末は全品10%OFF"));
  if (url.includes("/messages/m3")) return json({ ...mail("m3", "請求書", "経理", ""), payload: { mimeType: "text/html", headers: [{ name: "Subject", value: "請求書" }, { name: "From", value: "経理" }], body: { data: b64("<p>請求書を送付します</p>") } } });
  if (url.includes("routes.googleapis.com")) {
    const dep = new Date(`${at(13, 23)}`).toISOString(), arr = new Date(at(13, 58)).toISOString();
    return json({ routes: [{ duration: "2400s", legs: [{ endLocation: { latLng: { latitude: 35.68, longitude: 139.76 } }, steps: [
      { travelMode: "WALK", staticDuration: "240s" },
      { travelMode: "TRANSIT", staticDuration: "1200s", transitDetails: { stopDetails: { departureStop: { name: "光が丘" }, arrivalStop: { name: "東京" }, departureTime: dep, arrivalTime: arr }, transitLine: { nameShort: "大江戸線", vehicle: { type: "SUBWAY" } } } },
      { travelMode: "WALK", staticDuration: "180s" },
    ] }] }] });
  }
  if (url.includes("places:searchNearby") || url.includes("places:searchText")) {
    const body = JSON.parse(String(init?.body ?? "{}"));
    const t = (body.includedTypes ?? [])[0];
    if (t === "train_station") return json({ places: [{ id: "st", displayName: { text: "光が丘駅" } }] });
    return json({ places: [{ id: `p-${t ?? "txt"}`, displayName: { text: `テスト${t ?? "コワーキング"}` }, websiteUri: "https://example.com/reserve", reservable: true, currentOpeningHours: { openNow: true }, primaryTypeDisplayName: { text: "カフェ" } }] });
  }
  if (url.includes("geocode/json")) return json({ results: [{ address_components: [{ long_name: "練馬区", types: ["locality", "political"] }] }] });
  if (url.includes("open-meteo")) return json({ hourly: { time: Array.from({ length: 24 }, (_, i) => `${today}T${String(i).padStart(2, "0")}:00`), precipitation_probability: Array(24).fill(70) } });
  if (url.includes("generativelanguage.googleapis.com"))
    return json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ body: "テスト用アドバイス", events: [{ id: "e1", station: "東京", line: "丸ノ内線", exit: "4a出口", carHint: "前方3号車", walkSteps: ["a", "b"], walkMinutes: 2, alternatives: [{ station: "大手町", exit: "B7出口", walkMinutes: 5, note: "1駅手前" }], mailNotes: [] }] }) }] } }] });
  throw new Error(`unmocked fetch: ${url}`);
}) as typeof fetch;

Object.assign(process.env, { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "sec", GOOGLE_MAPS_API_KEY: "k", GEMINI_API_KEY: "g" });
const coords = { lat: 35.7585, lng: 139.6313 };

async function main() {
  // 1) Gemini あり
  const d = await buildConcierge({ coords, refreshToken: "RT" });
  assert.equal(d.sources.calendar, "live");
  assert.equal(d.sources.gmail, "live");
  assert.equal(d.stats?.calendars, 2, "選択中の2カレンダーのみ");
  const titles = d.agenda.filter((a) => !a.event.allDay).map((a) => a.event.title);
  assert.ok(d.agenda.some((a) => a.event.allDay), "終日予定も取得");
  assert.ok(!titles.includes("辞退した会議"), "辞退した予定は除外");
  assert.ok(titles.includes("家族の予定"), "複数カレンダーを統合");
  assert.deepEqual(titles.slice(0, 2), ["現場打合わせ", "家族の予定"], "開始時刻順");
  const e1 = d.agenda.find((a) => a.event.id === "e1")!;
  assert.ok(e1.route, "場所つき予定は経路あり");
  assert.equal(d.agenda.find((a) => a.event.id === "e3")!.route, undefined, "URLの場所は経路計算しない");
  assert.equal(d.agenda.find((a) => a.event.id === "e3")!.event.meetUrl, "https://meet.google.com/abc");
  assert.ok(e1.exits && e1.exits.length === 2, "出口の候補(おすすめ+代替)");
  assert.ok(d.advice.leaveAt, "出発リミットあり");
  assert.ok(d.advice.umbrella, "降水確率70%で傘");
  assert.ok(e1.mailNotes.some((n) => n.includes("QR")), "Geminiが空でもルールベースでメール要点を補完");
  assert.ok(!e1.mailNotes.join("").includes("過去の引用"), "引用部分は除外");
  assert.ok(d.spots.some((s) => s.url === "https://example.com/reserve"), "予約リンクつきスポット");
  assert.equal(d.area, "練馬区・光が丘駅周辺");

  // 2) Gemini なし（ルールベースのみ）
  delete process.env.GEMINI_API_KEY;
  const d2 = await buildConcierge({ coords, refreshToken: "RT" });
  assert.equal(d2.sources.ai, "off");
  assert.ok(d2.agenda.find((a) => a.event.id === "e1")!.mailNotes.some((n) => n.includes("1F総合受付")), "AIなしでも入館案内を抽出");
  assert.ok(d2.advice.body.length > 0);

  // 3) Google障害時でも落ちない
  const orig = globalThis.fetch;
  globalThis.fetch = (async (i: RequestInfo | URL, n?: RequestInit) => (String(i).includes("googleapis.com/gmail") ? json({}, 500) : orig(i, n))) as typeof fetch;
  const d3 = await buildConcierge({ coords, refreshToken: "RT" });
  assert.equal(d3.sources.gmail, "off");
  assert.equal(d3.sources.calendar, "live");
  console.log("OK: live-path integration (calendar/gmail/routes/places/gemini fallbacks)");
}
main().catch((e) => { console.error(e); process.exit(1); });

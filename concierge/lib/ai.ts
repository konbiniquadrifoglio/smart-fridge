import { cfg } from "./env";
import { hhmm } from "./time";
import type { CalEvent, MailSnippet, RoutePlan, ShoppingItem } from "./types";

export interface AiEvent {
  id: string;
  station?: string;
  line?: string;
  exit?: string;
  carHint?: string;
  walkSteps?: string[];
  walkMinutes?: number;
  note?: string;
  alternatives?: Omit<AiEvent, "id" | "alternatives" | "mailNotes" | "mailFrom" | "mailQuote">[];
  mailNotes?: string[];
  mailFrom?: string;
  mailQuote?: string;
}
export interface AiInsights {
  body: string;
  events: AiEvent[];
}

interface Ctx {
  now: Date;
  area: string;
  events: { event: CalEvent; route?: RoutePlan }[];
  mails: MailSnippet[];
  shopping: ShoppingItem[];
  rain: number | null;
}

/** Geminiで全コンテキストを統合し、先回りアドバイス・最寄り出口・乗車位置・メール要点を生成 */
export async function generateInsights(c: Ctx): Promise<AiInsights | null> {
  const { geminiKey, geminiModel } = cfg();
  if (!geminiKey) return null;
  const ev = c.events.map(({ event, route }) => ({
    id: event.id,
    title: event.title,
    start: hhmm(event.start),
    location: event.location,
    description: event.description?.slice(0, 400),
    leaveAt: route ? hhmm(route.departAt) : undefined,
    route: route?.steps.map((s) => (s.kind === "walk" ? `徒歩${s.minutes}分` : `${hhmm(s.startAt)}発 ${s.line} ${s.from}→${s.to} ${hhmm(s.endAt)}着`)),
    arrivalStation: route?.destStation,
    lastLine: route ? [...route.steps].reverse().find((s) => s.kind !== "walk")?.line : undefined,
  }));
  const prompt = `あなたは日本の都市交通に詳しいパーソナル・コンシェルジュです。次の情報から、ユーザーへの先回りアドバイスをJSONのみで返してください。

現在時刻: ${hhmm(c.now)} / 現在地: ${c.area}
降水確率(今後3時間の最大): ${c.rain ?? "不明"}%
予定と経路: ${JSON.stringify(ev)}
直近メール(件名/本文): ${JSON.stringify(c.mails.map((m) => ({ from: m.from, subject: m.subject, text: (m.body || m.snippet).slice(0, 500) })))}
買い物リスト(未購入): ${c.shopping.map((s) => s.name).join("、") || "なし"}

出力JSONの形式:
{
 "body": "最優先の予定の出発アドバイスを2〜3文。乗る電車(時刻・路線)、最短出口、雨が50%以上なら傘、買い物があれば立ち寄り提案を含める",
 "events": [{
   "id": "予定のid",
   "station": "降車駅名", "line": "降車時の路線", "exit": "目的地に最も近い出口番号(例: 4a出口)",
   "carHint": "改札・出口に近い乗車位置(例: 前方3号車付近)", "walkSteps": ["出口から目的地までの徒歩案内を2〜3ステップ"], "walkMinutes": 2,
   "note": "このおすすめ案の一言(例: 最短)",
   "alternatives": [{"station":"別の降車駅または別の出口案","line":"","exit":"","carHint":"","walkSteps":[""],"walkMinutes":3,"note":"違い(例: 1駅手前・徒歩+3分、混雑回避)"}],
   "mailNotes": ["その予定に関係するメールから抽出した入館方法・QR・担当者名などの要点(1行ずつ)"],
   "mailFrom": "関連メールの送信者", "mailQuote": "関連メール本文の該当部分"
 }]
}
alternativesには、経路上で現実的な別の降車駅・出口の候補を最大2件入れる(無ければ空配列)。
注意: 出口番号・乗車位置に確信が持てない場合は exit や carHint を空文字にし、推測で断定しないこと。経路にない事実は書かない。`;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.3, thinkingConfig: { thinkingBudget: 0 } },
    }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`gemini ${r.status}`);
  const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  const parsed = JSON.parse(text) as AiInsights;
  return { body: parsed.body ?? "", events: Array.isArray(parsed.events) ? parsed.events : [] };
}

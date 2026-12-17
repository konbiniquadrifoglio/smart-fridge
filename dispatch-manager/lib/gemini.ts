import { GoogleGenAI, Type } from "@google/genai";
import type { AnalyzeResult } from "./types";

export const DEFAULT_MODEL = "gemini-2.5-flash-lite";
export const getModel = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

const schema = {
  type: Type.OBJECT,
  properties: {
    site_name: { type: Type.STRING, nullable: true, description: "現場名・物件名" },
    address: { type: Type.STRING, nullable: true, description: "現場の住所" },
    work_date: {
      type: Type.STRING,
      nullable: true,
      description: "作業日時。日本時間の ISO 8601（例 2026-03-05T08:00:00+09:00）。時刻不明なら 00:00:00。",
    },
    client_name: { type: Type.STRING, nullable: true, description: "元請け・依頼主・担当者名" },
    source: { type: Type.STRING, nullable: true, enum: ["LINE", "メール", "PDF", "SMS", "手動"] },
    parking_status: { type: Type.STRING, nullable: true, enum: ["あり", "なし", "要確認"] },
    parking_note: { type: Type.STRING, nullable: true, description: "駐車場に関する補足（台数・場所・有料など）" },
    materials: { type: Type.ARRAY, items: { type: Type.STRING }, description: "必要な材料・機材・道具" },
    notes: { type: Type.STRING, nullable: true, description: "その他の注意事項・連絡事項" },
    summary: { type: Type.STRING, nullable: true, description: "案件の要点を1〜2文で" },
  },
  required: ["site_name", "address", "work_date", "client_name", "source", "parking_status", "parking_note", "materials", "notes", "summary"],
};

function jstNow() {
  const fmt = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
  });
  return fmt.format(new Date());
}

const SYSTEM = (hint: string) => `あなたは建築・内装・設備工事の現場手配を支援するアシスタントです。
入力（LINE/メール/SMSの文面、またはPDF・画像の依頼書）から手配に必要な情報を抽出し、JSONで返してください。

ルール:
- 今日は ${jstNow()}（日本時間）。「明日」「来週月曜」などは今日を基準に具体的な日付へ変換する。年が無ければ直近の未来の日付とする。
- 書かれていない項目は推測せず null（materials は空配列）にする。
- 駐車場の記載が無ければ parking_status は "要確認"。「停められない」「近隣コインパーキング」などは "なし"（補足は parking_note）。
- materials は1項目1要素の短い名詞句（例「石膏ボード 12.5mm x 20枚」）。
- source は入力の形式から推定: ${hint}
- 電話番号やメールアドレスなどの個人情報は notes に書かない。`;

export type AnalyzeInput = {
  text?: string;
  file?: { mimeType: string; base64: string };
  sourceHint?: string;
};

export async function analyze(input: AnalyzeInput): Promise<AnalyzeResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY が未設定です");

  const ai = new GoogleGenAI({ apiKey });
  const parts: Array<Record<string, unknown>> = [];
  if (input.text?.trim()) parts.push({ text: `【依頼内容】\n${input.text.trim()}` });
  if (input.file) parts.push({ inlineData: { mimeType: input.file.mimeType, data: input.file.base64 } });
  if (!parts.length) throw new Error("解析する内容がありません");

  const res = await ai.models.generateContent({
    model: getModel(),
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: SYSTEM(input.sourceHint || "LINE/メール/SMS/PDF のいずれか。画像のトーク画面は LINE。"),
      responseMimeType: "application/json",
      responseSchema: schema,
      temperature: 0.1,
    },
  });

  const raw = res.text;
  if (!raw) throw new Error("AIから応答がありませんでした");
  const parsed = JSON.parse(raw) as Partial<AnalyzeResult>;
  return {
    site_name: parsed.site_name ?? null,
    address: parsed.address ?? null,
    work_date: parsed.work_date ?? null,
    client_name: parsed.client_name ?? null,
    source: parsed.source ?? null,
    parking_status: parsed.parking_status ?? null,
    parking_note: parsed.parking_note ?? null,
    materials: Array.isArray(parsed.materials) ? parsed.materials.filter(Boolean) : [],
    notes: parsed.notes ?? null,
    summary: parsed.summary ?? null,
  };
}

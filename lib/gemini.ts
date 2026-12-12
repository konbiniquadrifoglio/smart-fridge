/** Gemini呼び出しの共通部分（サーバー側 /api/analyze-food と、ブラウザ直接呼び出しで共用） */
import { CATEGORY_LIST, STORAGE_LIST } from "./prompt";

/** 新規ユーザーに使えないモデルがあるため、順に試す（404なら次へ） */
export const GEMINI_MODELS = ["gemini-flash-latest", "gemini-3.5-flash", "gemini-3.5"];
export const geminiUrl = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
export const GEMINI_URL = geminiUrl(GEMINI_MODELS[0]);

export function geminiBody(prompt: string, images: string[]) {
  const parts: unknown[] = [{ text: prompt }];
  for (const img of images) {
    const m = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(img);
    if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  }
  return {
    imageCount: parts.length - 1,
    body: {
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING" },
              category: { type: "STRING", enum: CATEGORY_LIST },
              storage: { type: "STRING", enum: STORAGE_LIST },
              daysUntilExpiry: { type: "INTEGER" },
              expiryYear: { type: "INTEGER" },
              expiryMonth: { type: "INTEGER" },
              expiryDay: { type: "INTEGER" },
            },
            required: ["name", "category", "storage", "daysUntilExpiry", "expiryYear", "expiryMonth", "expiryDay"],
          },
        },
      },
    },
  };
}

export function geminiText(json: any): string {
  return json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "[]";
}

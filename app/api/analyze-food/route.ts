import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const CATEGORIES = ["肉・魚", "野菜・果物", "乳製品・卵", "調味料・その他"];
const STORAGES = ["冷蔵", "冷凍", "野菜室"];

const PROMPT = `あなたは家庭用冷蔵庫の在庫管理アシスタントです。
写真に写っている「食材そのもの」をすべて見つけ、JSON配列だけを返してください（説明文は不要）。
容器・袋・調理済み料理・食器・人物は無視し、食材として登録できるものだけを挙げてください。
同じ食材が複数写っていても1件にまとめてください。

各要素のフィールド:
- name: 食材名（日本語、例: 豚こま切れ肉、キャベツ、牛乳）
- category: "肉・魚" / "野菜・果物" / "乳製品・卵" / "調味料・その他" のいずれか
- storage: "冷蔵" / "冷凍" / "野菜室" のいずれか（最も一般的な保存場所）
- daysUntilExpiry: 購入から食べ切るまでの世間一般的な日持ち日数の目安（整数）
  目安: 生肉=3, 生魚=2, 葉物野菜=5, 根菜=14, 牛乳=7, 卵=14, ヨーグルト=10, 豆腐=4, 冷凍食品=30
パッケージに賞味期限の印字が読み取れる場合は、今日からの残り日数を優先してください。
食材が見当たらなければ空配列 [] を返してください。`;

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "no_key" }, { status: 503 });

  let images: string[] = [];
  try {
    const body = await req.json();
    images = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const parts: unknown[] = [{ text: PROMPT }];
  for (const img of images) {
    const m = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(img);
    if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  }
  if (parts.length === 1) return NextResponse.json({ error: "no_image" }, { status: 400 });

  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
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
              category: { type: "STRING", enum: CATEGORIES },
              storage: { type: "STRING", enum: STORAGES },
              daysUntilExpiry: { type: "INTEGER" },
            },
            required: ["name", "category", "storage", "daysUntilExpiry"],
          },
        },
      },
    }),
  });
  if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });

  try {
    const j = await res.json();
    const text: string = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "[]";
    const arr = JSON.parse(text);
    const items = (Array.isArray(arr) ? arr : [])
      .filter((x) => x && typeof x.name === "string" && x.name.trim())
      .map((x) => ({
        name: String(x.name).trim().slice(0, 30),
        category: CATEGORIES.includes(x.category) ? x.category : "調味料・その他",
        storage: STORAGES.includes(x.storage) ? x.storage : "冷蔵",
        daysUntilExpiry: Math.min(365, Math.max(0, Math.round(Number(x.daysUntilExpiry)) || 7)),
      }));
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "parse" }, { status: 502 });
  }
}

import { cfg } from "./env";
/** Geminiに1回問い合わせてJSONを返す。キー未設定・失敗時は null */
export async function geminiJson(prompt: string): Promise<unknown | null> {
  const { geminiKey, geminiModel } = cfg();
  if (!geminiKey) return null;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.3, thinkingConfig: { thinkingBudget: 0 } } }),
      cache: "no-store",
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const m = text.replace(/```json|```/g, "").match(/[\[{][\s\S]*[\]}]/);
    return m ? JSON.parse(m[0]) : null;
  } catch (e) {
    console.error("[gemini]", (e as Error).message);
    return null;
  }
}

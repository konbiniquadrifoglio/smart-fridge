/** 数量の単位: 個（1個・2個…）か、グラム（ひき肉など） */
export type Unit = "個" | "g";
export const unitOf = (u?: string): Unit => (u === "g" ? "g" : "個");
export const qtyStep = (u?: string) => (unitOf(u) === "g" ? 100 : 1);
export const qtyMax = (u?: string) => (unitOf(u) === "g" ? 99900 : 99);
export const clampQty = (q: number, u?: string) => Math.min(qtyMax(u), Math.max(1, Math.round(q) || 1));
/** 表示用: 個は「×3」（1個のときは出さない）、グラムは「500g」 */
export const fmtQty = (q = 1, u?: string) => (unitOf(u) === "g" ? `${q.toLocaleString()}g` : `×${q}`);
export const showQty = (q = 1, u?: string) => unitOf(u) === "g" || q > 1;
export const defaultQty = (u?: string) => (unitOf(u) === "g" ? 300 : 1);
/** 名前から単位を推定（ひき肉などはグラム） */
export const guessUnit = (name: string): Unit => (/ひき肉|ひきにく|挽き?肉|ミンチ|合い?挽/.test(name) ? "g" : "個");

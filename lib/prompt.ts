import type { Category, Storage } from "./types";

export const CATEGORY_LIST: Category[] = ["肉・魚", "野菜・果物", "乳製品・卵", "調味料・その他"];
export const STORAGE_LIST: Storage[] = ["冷蔵", "冷凍", "野菜室"];

export const PROMPT = `あなたは家庭用冷蔵庫の在庫管理アシスタントです。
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

export type AnalyzeMode = "multi" | "pair";

/** 商品名の写真(1枚目)と賞味期限の写真(2枚目)から、1品を登録するためのプロンプト */
export function pairPrompt(today: string, hasLabel: boolean) {
  return `あなたは家庭用冷蔵庫の在庫管理アシスタントです。今日は ${today} です。
${hasLabel ? "1枚目は商品（パッケージ）の写真、2枚目は賞味期限・消費期限の表示部分の写真です。" : "1枚の写真は商品（パッケージ）です。賞味期限の写真はありません。"}
商品1品分の情報を、要素が1つだけのJSON配列で返してください（説明文は不要）。

フィールド:
- name: 商品名（日本語。メーカー名や容量は省き、例: 牛乳、絹ごし豆腐、豚こま切れ肉）
- category: "肉・魚" / "野菜・果物" / "乳製品・卵" / "調味料・その他" のいずれか
- storage: "冷蔵" / "冷凍" / "野菜室" のいずれか（最も一般的な保存場所）
- daysUntilExpiry: 世間一般的な日持ち日数の目安（整数）。expiryDate が読めた場合は使われません
- expiryDate: ${hasLabel ? "2枚目から読み取った賞味期限（YYYY-MM-DD）。「26.12.20」「2026/12/20」「R8.12.20」などの表記は西暦に直す。年が無ければ今日以降で最も近い日付にする。年月だけの場合はその月の末日。読み取れなければ空文字" : "空文字"}`;
}

/** AIの出力を検証して、アプリで使える形に整える */
export function sanitizeItems(arr: unknown) {
  return (Array.isArray(arr) ? arr : [])
    .filter((x) => x && typeof x.name === "string" && x.name.trim())
    .map((x) => ({
      name: String(x.name).trim().slice(0, 30),
      category: (CATEGORY_LIST.includes(x.category) ? x.category : "調味料・その他") as Category,
      storage: (STORAGE_LIST.includes(x.storage) ? x.storage : "冷蔵") as Storage,
      daysUntilExpiry: Math.min(365, Math.max(0, Math.round(Number(x.daysUntilExpiry)) || 7)),
      ...(typeof x.expiryDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.expiryDate) ? { expiryDate: x.expiryDate } : {}),
    }));
}

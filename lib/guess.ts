import type { Category, Storage } from "./types";

interface Guess {
  category: Category;
  storage: Storage;
  days: number;
}

const RULES: [RegExp, Guess][] = [
  [/冷凍|アイス/, { category: "調味料・その他", storage: "冷凍", days: 30 }],
  [/もやし/, { category: "野菜・果物", storage: "冷蔵", days: 2 }],
  [/豆腐/, { category: "調味料・その他", storage: "冷蔵", days: 4 }],
  [/納豆/, { category: "調味料・その他", storage: "冷蔵", days: 10 }],
  [/牛乳|豆乳/, { category: "乳製品・卵", storage: "冷蔵", days: 7 }],
  [/ヨーグルト/, { category: "乳製品・卵", storage: "冷蔵", days: 10 }],
  [/チーズ/, { category: "乳製品・卵", storage: "冷蔵", days: 30 }],
  [/バター/, { category: "乳製品・卵", storage: "冷蔵", days: 60 }],
  [/卵|たまご|玉子/, { category: "乳製品・卵", storage: "冷蔵", days: 14 }],
  [/ひき肉|挽き肉|こま切れ|肉|ハム|ベーコン|ソーセージ|鶏|豚|牛/, { category: "肉・魚", storage: "冷蔵", days: 3 }],
  [/魚|鮭|さけ|サバ|さば|刺身|エビ|えび|イカ|いか|たこ|しらす/, { category: "肉・魚", storage: "冷蔵", days: 2 }],
  [/玉ねぎ|たまねぎ|玉葱|にんじん|人参|大根|じゃがいも|ジャガイモ|さつまいも|ごぼう/, { category: "野菜・果物", storage: "野菜室", days: 14 }],
  [/りんご|リンゴ|みかん|オレンジ/, { category: "野菜・果物", storage: "野菜室", days: 14 }],
  [/いちご|イチゴ|ぶどう|ブドウ/, { category: "野菜・果物", storage: "冷蔵", days: 3 }],
  [/キャベツ|レタス|ほうれん草|小松菜|白菜|ねぎ|ネギ|ブロッコリー|トマト|きゅうり|キュウリ|なす|ナス|ピーマン|野菜|バナナ/, { category: "野菜・果物", storage: "野菜室", days: 5 }],
  [/パン/, { category: "調味料・その他", storage: "冷蔵", days: 5 }],
];

export function guessFood(name: string): Guess {
  for (const [re, g] of RULES) if (re.test(name)) return g;
  return { category: "調味料・その他", storage: "冷蔵", days: 7 };
}

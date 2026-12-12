import { addDaysFromToday } from "./dates";
import { uid } from "./id";
import type { AppData } from "./types";

export const DEFAULT_MEMBERS = [
  { id: "me", emoji: "p:person", name: "自分" },
  { id: "mom", emoji: "p:woman", name: "母親" },
  { id: "dad", emoji: "p:man", name: "父親" },
];

export function emptyData(): AppData {
  return { members: DEFAULT_MEMBERS, inventory: [], shopping: [], logs: [] };
}

/** 初回だけ入れる動作確認用サンプル（期限は今日基準） */
export function sampleData(): AppData {
  const now = new Date().toISOString();
  const inv = (name: string, category: any, storage: any, days: number, by = "mom") => ({
    id: uid(), name, category, storage, expiresOn: addDaysFromToday(days), addedBy: by, createdAt: now,
  });
  const shop = (name: string, by: string) => ({ id: uid(), name, addedBy: by, createdAt: now, done: false });
  return {
    members: DEFAULT_MEMBERS,
    inventory: [
      inv("豚こま切れ肉", "肉・魚", "冷蔵", 0),
      inv("牛乳", "乳製品・卵", "冷蔵", 1),
      inv("ほうれん草", "野菜・果物", "野菜室", 2),
      inv("ヨーグルト", "乳製品・卵", "冷蔵", 3),
      inv("キャベツ", "野菜・果物", "野菜室", 5),
      inv("卵", "乳製品・卵", "冷蔵", 12),
      inv("冷凍餃子", "調味料・その他", "冷凍", 25),
    ],
    shopping: [shop("食パン", "mom"), shop("もやし", "dad")],
    logs: [],
  };
}

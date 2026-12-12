export const STORAGES = ["冷蔵", "冷凍", "常温"] as const;
export type Storage = (typeof STORAGES)[number];

export const CATEGORIES = ["肉・魚", "野菜・果物", "乳製品・卵", "調味料・その他"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_EMOJI: Record<Category, string> = {
  "肉・魚": "🥩",
  "野菜・果物": "🥬",
  "乳製品・卵": "🥛",
  "調味料・その他": "🧂",
};

/** 以前「野菜室」だったデータは「常温」として扱う（DB側の値は互換のため野菜室のまま） */
export const fixStorage = <T extends { storage: string }>(x: T): T => ((x.storage as string) === "野菜室" ? { ...x, storage: "常温" } : x);
export const fixData = <D extends { inventory: { storage: string }[] }>(d: D): D => ({ ...d, inventory: d.inventory.map(fixStorage) });

export interface Member {
  id: string;
  emoji: string;
  name: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: Category;
  storage: Storage;
  /** 賞味期限 YYYY-MM-DD（ローカル日付） */
  expiresOn: string;
  /** 個数（1以上） */
  quantity?: number;
  /** 数量の単位（"個" か "g"。省略は個） */
  unit?: string;
  addedBy: string;
  createdAt: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  addedBy: string;
  createdAt: string;
  done: boolean;
  /** 個数（1以上） */
  quantity?: number;
  unit?: string;
  /** 買った値段（円・任意） */
  price?: number;
  /** 買ったお店（任意） */
  store?: string;
  boughtBy?: string;
  boughtAt?: string;
  movedToFridge?: boolean;
}

/** 誰かの行動の種類（通知・履歴に出る） */
export type LogType = "shop_added" | "bought" | "fridge_added" | "used_up" | "frozen" | "fridge";

export interface ActivityLog {
  id: string;
  type: LogType;
  memberId: string;
  memberEmoji: string;
  memberName: string;
  item: string;
  at: string;
}

export interface AppData {
  members: Member[];
  inventory: InventoryItem[];
  shopping: ShoppingItem[];
  logs: ActivityLog[];
}

/** AI解析・手入力で共通の「登録前」食材 */
export interface DraftFood {
  key: string;
  name: string;
  category: Category;
  storage: Storage;
  daysUntilExpiry: number;
  /** 個数（省略時は1） */
  quantity?: number;
  unit?: string;
  /** ラベル写真から読み取った賞味期限（YYYY-MM-DD） */
  expiryDate?: string;
}

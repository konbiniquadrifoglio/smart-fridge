"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { addDays, addDaysFromToday } from "./dates";
import { guessFood } from "./guess";
import { uid } from "./id";
import { emptyData, sampleData, DEFAULT_MEMBERS } from "./seed";
import { fetchAll, isRemote, pushDiff, remoteReady, seedsOnEmpty, subscribe } from "./remote";
import { fixData } from "./types";
import { clampQty, fmtQty, showQty, unitOf } from "./qty";
import type { ActivityLog, AppData, Storage, DraftFood, InventoryItem, Member, ShoppingItem } from "./types";

/**
 * ローカル（localStorage）実装。
 * Supabase接続時は、この Store の各アクションを lib/supabase 側のリポジトリ呼び出しに
 * 差し替えるだけで画面側は変更不要になる想定。
 */
const DATA_KEY = "sf:data:v1";
const USER_KEY = "sf:currentUser";
/** 共有モードで最後に取得したデータ（オフライン起動用の読み取りキャッシュ） */
const CACHE_KEY = "sf:cache:v1";
const saveCache = (d: AppData) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(d));
  } catch {}
};
const loadCache = (): AppData | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? fixData(JSON.parse(raw) as AppData) : null;
  } catch {
    return null;
  }
};
const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("通信がタイムアウトしました")), ms))]);

interface Store {
  ready: boolean;
  /** Supabase同期の失敗メッセージ（なければnull） */
  syncError: string | null;
  remote: boolean;
  data: AppData;
  currentUser: Member | null;
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
  selectUser: (id: string) => void;
  addMember: (name: string, emoji: string) => void;
  updateMember: (id: string, patch: Partial<Pick<Member, "name" | "emoji">>) => void;
  removeMember: (id: string) => void;
  memberById: (id: string) => Member | undefined;
  addInventory: (drafts: DraftFood[], fromShoppingId?: string) => void;
  /** n を指定すると、その分だけ減らす（全量以上なら使い切り）。使った分のアイテムを返す */
  useUp: (id: string, n?: number) => InventoryItem | undefined;
  moveToFreezer: (id: string) => void;
  /** 全量を別の保存場所へ移す（冷凍庫へは期限＋20日） */
  moveStorage: (id: string, target: Storage) => void;
  /** 個数のうちn個を別の保存場所へ分ける（元の食材は残りの個数になる） */
  splitInventory: (id: string, n: number, target: Storage) => void;
  /** 買い足し: 在庫の数量を n 増やす */
  addStock: (id: string, n: number) => void;
  /** 消費の取り消し: 消費前の状態の食材に戻す（残っていれば数量を戻し、消えていれば復活） */
  restoreItem: (item: InventoryItem) => void;
  addShopping: (name: string, quantity?: number, unit?: string) => "added" | "duplicate" | "invalid";
  setShoppingQuantity: (id: string, quantity: number, unit?: string) => void;
  setShoppingPrice: (id: string, price: number | undefined, store: string) => void;
  removeShopping: (id: string) => void;
  toggleBought: (id: string) => ShoppingItem | undefined;
  moveBoughtToFridge: (id: string) => InventoryItem | undefined;
  /** 他端末（他タブ）の購入ログが届いたときのコールバック登録 */
  onRemoteLog: (cb: (log: ActivityLog) => void) => void;
}

const Ctx = createContext<Store | null>(null);
export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<AppData>(emptyData());
  const [userId, setUserId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const remoteOn = useRef(false);
  const [usingRemote, setUsingRemote] = useState(false);
  const dataRef = useRef(data);
  const userRef = useRef<string | null>(null);
  const remoteCb = useRef<(log: ActivityLog) => void>(() => {});

  const commit = useCallback((fn: (d: AppData) => AppData) => {
    const prev = dataRef.current;
    const next = fn(prev);
    dataRef.current = next;
    setData(next);
    if (remoteOn.current) {
      // 書き込みは直列化（Realtime再取得が未反映の変更を巻き戻さないため）
      queue.current = queue.current
        .then(() => pushDiff(prev, next))
        .then(() => setSyncError(null))
        .catch((e) => setSyncError(String(e?.message ?? e)));
    } else {
      try {
        localStorage.setItem(DATA_KEY, JSON.stringify(next));
      } catch {}
    }
  }, []);

  // 初期読み込み
  useEffect(() => {
    const finish = (d: AppData) => {
      dataRef.current = d;
      setData(d);
      let u: string | null = null;
      try {
        u = localStorage.getItem(USER_KEY);
      } catch {}
      userRef.current = u && d.members.some((m) => m.id === u) ? u : null;
      setUserId(userRef.current);
      setReady(true);
    };

    let off = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dead = false;

    const startLocal = () => {
      let d: AppData;
      try {
        const raw = localStorage.getItem(DATA_KEY);
        d = raw ? fixData(JSON.parse(raw) as AppData) : sampleData();
      } catch {
        d = sampleData();
      }
      // 古い「買ったもの」を掃除（7日より前）
      const limit = Date.now() - 7 * 86400000;
      d = { ...d, shopping: d.shopping.filter((s) => !s.done || !s.boughtAt || new Date(s.boughtAt).getTime() > limit) };
      try {
        localStorage.setItem(DATA_KEY, JSON.stringify(d));
      } catch {}
      finish(d);
    };

    const reload = async () => {
      await queue.current; // 自分の未送信の書き込みが終わってから取得
      const next = await fetchAll();
      if (dead) return;
      const known = new Set(dataRef.current.logs.map((l) => l.id));
      next.logs.filter((l) => !known.has(l.id)).forEach((l) => remoteCb.current(l));
      dataRef.current = next;
      setData(next);
      saveCache(next);
      setSyncError(null);
    };

    (async () => {
      // 共有DBが使えない環境（接続先未設定・プレビュー等）は、端末内保存モードで動かす
      const on = isRemote && (await remoteReady().catch(() => false));
      if (dead) return;
      remoteOn.current = on;
      setUsingRemote(on);
      if (!on) return startLocal();
      try {
        let d = await withTimeout(fetchAll(), 6000);
        if (d.members.length === 0 && seedsOnEmpty) {
          // 初回: 既定の家族メンバーをDBに登録
          const seeded = { ...d, members: DEFAULT_MEMBERS };
          await pushDiff(d, seeded);
          d = seeded;
        }
        if (dead) return;
        saveCache(d);
        finish(d);
        off = subscribe(() => {
          clearTimeout(timer);
          timer = setTimeout(() => reload().catch((e) => setSyncError(String(e?.message ?? e))), 150);
        });
      } catch (e: any) {
        setSyncError(String(e?.message ?? e));
        finish(loadCache() ?? emptyData());
      }
    })();
    return () => {
      dead = true;
      clearTimeout(timer);
      off();
    };
  }, []);

  // 別タブ・別ウィンドウの変更を即反映（Supabase Realtime の代わり）
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (remoteOn.current || e.key !== DATA_KEY || !e.newValue) return;
      try {
        const next = fixData(JSON.parse(e.newValue) as AppData);
        const known = new Set(dataRef.current.logs.map((l) => l.id));
        next.logs.filter((l) => !known.has(l.id)).forEach((l) => remoteCb.current(l));
        dataRef.current = next;
        setData(next);
      } catch {}
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const currentUser = useMemo(() => data.members.find((m) => m.id === userId) ?? null, [data.members, userId]);
  const me = () => dataRef.current.members.find((m) => m.id === userRef.current);
  /** 操作した人・内容・時刻を記録する（他の家族への通知と履歴のもと） */
  const mkLog = (type: ActivityLog["type"], item: string): ActivityLog | null => {
    const u = me();
    if (!u) return null;
    return { id: uid(), type, memberId: u.id, memberEmoji: u.emoji, memberName: u.name, item, at: new Date().toISOString() };
  };
  const withLog = (d: AppData, log: ActivityLog | null): AppData =>
    log ? { ...d, logs: [log, ...d.logs].slice(0, 100) } : d;

  const store: Store = {
    ready,
    syncError,
    remote: usingRemote,
    data,
    currentUser,
    pickerOpen,
    openPicker: () => setPickerOpen(true),
    closePicker: () => setPickerOpen(false),
    selectUser: (id) => {
      userRef.current = id;
      setUserId(id);
      try {
        localStorage.setItem(USER_KEY, id);
      } catch {}
      setPickerOpen(false);
    },
    addMember: (name, emoji) => {
      const n = name.trim();
      if (!n) return;
      commit((d) => ({ ...d, members: [...d.members, { id: uid(), emoji, name: n }] }));
    },
    updateMember: (id, patch) =>
      commit((d) => ({ ...d, members: d.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
    removeMember: (id) => {
      if (dataRef.current.members.length <= 1) return; // 最後の1人は消せない
      commit((d) => ({ ...d, members: d.members.filter((m) => m.id !== id) }));
    },
    memberById: (id) => data.members.find((m) => m.id === id),

    addInventory: (drafts, fromShoppingId) => {
      const u = me();
      if (!u || drafts.length === 0) return;
      const now = new Date().toISOString();
      const items: InventoryItem[] = drafts.map((x) => ({
        id: uid(),
        name: x.name.trim() || "食材",
        category: x.category,
        storage: x.storage,
        expiresOn: addDaysFromToday(x.daysUntilExpiry),
        quantity: clampQty(x.quantity ?? 1, x.unit),
        unit: unitOf(x.unit),
        addedBy: u.id,
        createdAt: now,
      }));
      const label = items.length > 1 ? `${items[0].name} ほか${items.length - 1}品` : items[0].name;
      const log = mkLog("fridge_added", label);
      commit((d) =>
        withLog(
          {
            ...d,
            inventory: [...d.inventory, ...items],
            shopping: fromShoppingId
              ? d.shopping.map((s) => (s.id === fromShoppingId ? { ...s, movedToFridge: true } : s))
              : d.shopping,
          },
          log
        )
      );
    },
    useUp: (id, n) => {
      const item = dataRef.current.inventory.find((i) => i.id === id);
      if (!item) return undefined;
      const total = item.quantity ?? 1;
      if (n !== undefined && n >= 1 && n < total) {
        const log = mkLog("used_up", `${item.name}（${item.unit === "g" ? `${n}g` : `${n}個`}）`);
        commit((d) => withLog({ ...d, inventory: d.inventory.map((i) => (i.id === id ? { ...i, quantity: total - n } : i)) }, log));
        return { ...item, quantity: n };
      }
      const log = mkLog("used_up", item.name);
      commit((d) => withLog({ ...d, inventory: d.inventory.filter((i) => i.id !== id) }, log));
      return item;
    },
    restoreItem: (item) => {
      commit((d) => ({
        ...d,
        inventory: d.inventory.some((i) => i.id === item.id)
          ? d.inventory.map((i) => (i.id === item.id ? item : i))
          : [item, ...d.inventory],
      }));
    },
    addStock: (id, n) => {
      const item = dataRef.current.inventory.find((i) => i.id === id);
      if (!item || n < 1) return;
      const q = clampQty((item.quantity ?? 1) + n, item.unit);
      commit((d) => ({ ...d, inventory: d.inventory.map((i) => (i.id === id ? { ...i, quantity: q, unit: unitOf(i.unit) } : i)) }));
    },
    splitInventory: (id, n, target) => {
      const item = dataRef.current.inventory.find((i) => i.id === id);
      const total = item?.quantity ?? 1;
      if (!item || target === item.storage || n < 1 || n >= total) return;
      const unit = unitOf(item.unit);
      const moved: InventoryItem = {
        ...item,
        id: uid(),
        storage: target,
        quantity: n,
        unit,
        expiresOn: target === "冷凍" ? addDays(item.expiresOn, 20) : item.expiresOn,
        createdAt: new Date().toISOString(),
      };
      commit((d) => ({
        ...d,
        inventory: [...d.inventory.map((i) => (i.id === id ? { ...i, quantity: total - n } : i)), moved],
      }));
    },
    moveStorage: (id, target) => {
      const item = dataRef.current.inventory.find((i) => i.id === id);
      if (!item || item.storage === target) return;
      const log = target === "冷凍" ? mkLog("frozen", item.name) : null;
      const move = (d: AppData): AppData => ({
        ...d,
        inventory: d.inventory.map((i) =>
          i.id === id ? { ...i, storage: target, expiresOn: target === "冷凍" ? addDays(i.expiresOn, 20) : i.expiresOn } : i
        ),
      });
      commit((d) => (log ? withLog(move(d), log) : move(d)));
    },
    moveToFreezer: (id) => {
      const item = dataRef.current.inventory.find((i) => i.id === id);
      if (!item || item.storage === "冷凍") return;
      const log = mkLog("frozen", item.name);
      commit((d) =>
        withLog(
          {
            ...d,
            inventory: d.inventory.map((i) => (i.id === id ? { ...i, storage: "冷凍", expiresOn: addDays(i.expiresOn, 20) } : i)),
          },
          log
        )
      );
    },

    addShopping: (name, quantity = 1, unit) => {
      const u = me();
      const n = name.trim();
      if (!u || !n) return "invalid";
      if (dataRef.current.shopping.some((s) => !s.done && s.name === n)) return "duplicate";
      const un = unitOf(unit);
      const q = clampQty(quantity, un);
      const item: ShoppingItem = { id: uid(), name: n, addedBy: u.id, createdAt: new Date().toISOString(), done: false, quantity: q, unit: un };
      const log = mkLog("shop_added", showQty(q, un) ? `${n} ${fmtQty(q, un)}` : n);
      commit((d) => withLog({ ...d, shopping: [item, ...d.shopping] }, log));
      return "added";
    },
    setShoppingQuantity: (id, quantity, unit) => {
      const q = clampQty(quantity, unit);
      commit((d) => ({ ...d, shopping: d.shopping.map((s) => (s.id === id ? { ...s, quantity: q } : s)) }));
    },
    setShoppingPrice: (id, price, store) => {
      const p = price !== undefined && Number.isFinite(price) && price >= 0 ? Math.round(price) : undefined;
      const st = store.trim().slice(0, 20) || undefined;
      commit((d) => ({ ...d, shopping: d.shopping.map((s) => (s.id === id ? { ...s, price: p, store: st } : s)) }));
    },
    removeShopping: (id) => commit((d) => ({ ...d, shopping: d.shopping.filter((s) => s.id !== id) })),
    toggleBought: (id) => {
      const u = me();
      const item = dataRef.current.shopping.find((s) => s.id === id);
      if (!u || !item) return undefined;
      if (item.done) {
        // 取り消し
        commit((d) => ({
          ...d,
          shopping: d.shopping.map((s) =>
            s.id === id ? { ...s, done: false, boughtBy: undefined, boughtAt: undefined, movedToFridge: false } : s
          ),
        }));
        return item;
      }
      const at = new Date().toISOString();
      const log: ActivityLog = {
        id: uid(), type: "bought", memberId: u.id, memberEmoji: u.emoji, memberName: u.name, item: item.name, at,
      };
      commit((d) => ({
        ...d,
        shopping: d.shopping.map((s) => (s.id === id ? { ...s, done: true, boughtBy: u.id, boughtAt: at } : s)),
        logs: [log, ...d.logs].slice(0, 100),
      }));
      return { ...item, done: true, boughtBy: u.id, boughtAt: at };
    },
    moveBoughtToFridge: (id) => {
      const u = me();
      const item = dataRef.current.shopping.find((s) => s.id === id);
      if (!u || !item || item.movedToFridge) return undefined;
      const g = guessFood(item.name);
      const inv: InventoryItem = {
        id: uid(), name: item.name, category: g.category, storage: g.storage,
        expiresOn: addDaysFromToday(g.days), addedBy: u.id, createdAt: new Date().toISOString(),
      };
      const log = mkLog("fridge_added", item.name);
      commit((d) =>
        withLog(
          {
            ...d,
            inventory: [...d.inventory, inv],
            shopping: d.shopping.map((s) => (s.id === id ? { ...s, movedToFridge: true } : s)),
          },
          log
        )
      );
      return inv;
    },
    onRemoteLog: (cb) => {
      remoteCb.current = cb;
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}


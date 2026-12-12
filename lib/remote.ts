import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getConfig } from "./config";
import { diff } from "./diff";
import type { ActivityLog, AppData, InventoryItem, Member, ShoppingItem } from "./types";

/** 接続先（Supabase）の有無は実行時の設定で決まる。未設定なら端末内保存モード */
export const isRemote = true;
/** 接続先が実際に使えるか（Supabaseは環境変数があれば使える） */
export async function remoteReady() {
  const c = getConfig();
  return !!c.supabaseUrl && !!c.supabaseKey;
}
/** 空のDBに既定の家族メンバーを自動登録するか */
export const seedsOnEmpty = true;

let client: SupabaseClient | null = null;
function sb() {
  if (!client) {
    const c = getConfig();
    client = createClient(c.supabaseUrl, c.supabaseKey, { realtime: { params: { eventsPerSecond: 10 } } });
  }
  return client;
}

// ---- 行 <-> アプリ型 の変換 ----
const toInv = (r: any): InventoryItem => ({
  id: r.id, name: r.name, category: r.category, storage: r.storage === "野菜室" ? "常温" : r.storage,
  expiresOn: r.expires_on, quantity: Math.max(1, Number(r.quantity) || 1), unit: r.unit === "g" ? "g" : "個", addedBy: r.added_by, createdAt: r.created_at,
});
const fromInv = (i: InventoryItem) => ({
  id: i.id, name: i.name, category: i.category, storage: i.storage === "常温" ? "野菜室" : i.storage,
  expires_on: i.expiresOn, quantity: i.quantity ?? 1, unit: i.unit === "g" ? "g" : "個", added_by: i.addedBy, created_at: i.createdAt,
});
const toShop = (r: any): ShoppingItem => ({
  id: r.id, name: r.name, addedBy: r.added_by, createdAt: r.created_at, done: r.done, quantity: Math.max(1, Number(r.quantity) || 1), unit: r.unit === "g" ? "g" : "個",
  price: r.price ?? undefined, store: r.store ?? undefined,
  boughtBy: r.bought_by ?? undefined, boughtAt: r.bought_at ?? undefined, movedToFridge: r.moved_to_fridge,
});
const fromShop = (s: ShoppingItem) => ({
  id: s.id, name: s.name, added_by: s.addedBy, created_at: s.createdAt, done: s.done, quantity: s.quantity ?? 1, unit: s.unit === "g" ? "g" : "個",
  price: s.price ?? null, store: s.store ?? null,
  bought_by: s.boughtBy ?? null, bought_at: s.boughtAt ?? null, moved_to_fridge: !!s.movedToFridge,
});
const toLog = (r: any): ActivityLog => ({
  id: r.id, type: r.type, memberId: r.member_id, memberEmoji: r.member_emoji,
  memberName: r.member_name, item: r.item, at: r.at,
});
const fromLog = (l: ActivityLog) => ({
  id: l.id, type: l.type, member_id: l.memberId, member_emoji: l.memberEmoji,
  member_name: l.memberName, item: l.item, at: l.at,
});

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? []) as T;
}

export async function fetchAll(): Promise<AppData> {
  const c = sb();
  const [m, i, s, l] = await Promise.all([
    c.from("members").select("*").order("created_at"),
    c.from("inventory_items").select("*"),
    c.from("shopping_items").select("*").order("created_at", { ascending: false }),
    c.from("activity_logs").select("*").order("at", { ascending: false }).limit(100),
  ]);
  return {
    members: (check(m, "members") as Member[]).map((x: any) => ({ id: x.id, emoji: x.emoji, name: x.name })),
    inventory: (check(i, "inventory") as any[]).map(toInv),
    shopping: (check(s, "shopping") as any[]).map(toShop),
    logs: (check(l, "logs") as any[]).map(toLog),
  };
}

/** prev→next の差分だけをSupabaseへ反映する */
export async function pushDiff(prev: AppData, next: AppData) {
  const c = sb();
  const jobs: PromiseLike<{ error: { message: string } | null }>[] = [];

  const m = diff(prev.members, next.members);
  if (m.upserts.length) jobs.push(c.from("members").upsert(m.upserts));
  if (m.deletes.length) jobs.push(c.from("members").delete().in("id", m.deletes));

  const i = diff(prev.inventory, next.inventory);
  if (i.upserts.length) {
    // quantity列がまだ無いDB（SQL未更新）でも動くよう、失敗したら個数なしで再送する
    const rows = i.upserts.map(fromInv);
    jobs.push(
      (async () => {
        const r = await c.from("inventory_items").upsert(rows);
        if (r.error && /quantity|unit/i.test(r.error.message)) {
          return c.from("inventory_items").upsert(rows.map(({ quantity: _q, unit: _u, ...rest }) => rest));
        }
        return r;
      })()
    );
  }
  if (i.deletes.length) jobs.push(c.from("inventory_items").delete().in("id", i.deletes));

  const s = diff(prev.shopping, next.shopping);
  if (s.upserts.length) {
    const rows = s.upserts.map(fromShop);
    jobs.push(
      (async () => {
        const r = await c.from("shopping_items").upsert(rows);
        if (r.error && /quantity|unit|price|store/i.test(r.error.message)) {
          // 新しい列がまだ無いDB（SQL未更新）でも動くよう、該当の列を外して再送する
          return c.from("shopping_items").upsert(rows.map(({ quantity: _q, unit: _u, price: _p, store: _s, ...rest }) => rest));
        }
        return r;
      })()
    );
  }
  if (s.deletes.length) jobs.push(c.from("shopping_items").delete().in("id", s.deletes));

  // ログは追加のみ（100件を超えて押し出された分はDBには残す）
  const known = new Set(prev.logs.map((l) => l.id));
  const newLogs = next.logs.filter((l) => !known.has(l.id));
  if (newLogs.length) jobs.push(c.from("activity_logs").insert(newLogs.map(fromLog)));
  // 「サンプル全消去」など、ログが空にされた場合はDBも空にする
  if (next.logs.length === 0 && prev.logs.length > 0) jobs.push(c.from("activity_logs").delete().neq("id", ""));

  // 参照順序: members → それ以外（外部キーは張っていないので並列で可）
  const results = await Promise.all(jobs);
  const err = results.find((r) => r.error)?.error;
  if (err) throw new Error(err.message);
}

/** 4テーブルのどれかが変わったら通知。戻り値は購読解除関数 */
export function subscribe(onChange: () => void) {
  const c = sb();
  const ch = c.channel("family-sync");
  for (const table of ["members", "inventory_items", "shopping_items", "activity_logs"]) {
    ch.on("postgres_changes", { event: "*", schema: "public", table }, onChange);
  }
  ch.subscribe();
  return () => {
    c.removeChannel(ch);
  };
}

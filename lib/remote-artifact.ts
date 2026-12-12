import { diff } from "./diff";
import type { ActivityLog, AppData, InventoryItem, Member, ShoppingItem } from "./types";

/**
 * アーティファクト版の共有DB（claude の db 機能）。
 * 1件=1ドキュメント。コレクション: members / inventory / shopping / logs
 */
export const isRemote = true;
/** 既定メンバーは公開後に管理側から投入する（読み込み時に勝手に書かない） */
export const seedsOnEmpty = false;

const NAMES = ["members", "inventory", "shopping", "logs"] as const;
type Name = (typeof NAMES)[number];
const DEFAULT_ORDER = ["me", "mom", "dad"];

let dbPromise: Promise<any> | null = null;
function getDb(): Promise<any> {
  return (dbPromise ??= (async () => {
    try {
      const c = (window as any).claude;
      if (!c?.use) return null;
      return await Promise.race([c.use("db"), new Promise((r) => setTimeout(() => r(null), 12000))]);
    } catch {
      return null;
    }
  })());
}
export async function remoteReady() {
  return !!(await getDb());
}

const cache: Partial<Record<Name, any[]>> = {};
const listeners = new Set<() => void>();
let live = false;
let started: Promise<void> | null = null;

function start() {
  return (started ??= new Promise<void>(async (resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("共有データの読み込みがタイムアウトしました")), 20000);
    const db = await getDb();
    if (!db) return reject(new Error("共有データが使えません（サインインが必要です）"));
    let pending = NAMES.length;
    for (const name of NAMES) {
      const col = db.collection(name);
      const q = name === "logs" ? col.orderBy("at", "desc").limit(100) : col;
      q.onSnapshot(
        (snap: any) => {
          const first = cache[name] === undefined;
          cache[name] = snap.docs.map((d: any) => ({ ...d.data() }));
          if (!live) {
            if (first && --pending === 0) {
              live = true;
              clearTimeout(timeout);
              resolve();
            }
          } else listeners.forEach((f) => f());
        },
        (err: any) => reject(err instanceof Error ? err : new Error(String(err?.message ?? err)))
      );
    }
  }));
}

function assemble(): AppData {
  const rank = (m: Member) => {
    const i = DEFAULT_ORDER.indexOf(m.id);
    return i >= 0 ? i : 99;
  };
  return {
    members: ((cache.members ?? []) as Member[])
      .map((x) => ({ id: x.id, emoji: x.emoji, name: x.name }))
      .sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id)),
    inventory: (cache.inventory ?? []) as InventoryItem[],
    shopping: ((cache.shopping ?? []) as ShoppingItem[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    logs: ((cache.logs ?? []) as ActivityLog[]).sort((a, b) => b.at.localeCompare(a.at)),
  };
}

export async function fetchAll(): Promise<AppData> {
  await start();
  return assemble();
}

/** undefined を含むとDBに保存できないので取り除く */
const clean = (x: unknown) => JSON.parse(JSON.stringify(x));

export async function pushDiff(prev: AppData, next: AppData) {
  const db = await getDb();
  if (!db) throw new Error("共有データが使えません");
  const jobs: Promise<unknown>[] = [];
  const apply = <T extends { id: string }>(col: string, p: T[], n: T[]) => {
    const d = diff(p, n);
    d.upserts.forEach((x) => jobs.push(db.doc(`${col}/${x.id}`).set(clean(x))));
    d.deletes.forEach((id) => jobs.push(db.doc(`${col}/${id}`).delete()));
  };
  apply("members", prev.members, next.members);
  apply("inventory", prev.inventory, next.inventory);
  apply("shopping", prev.shopping, next.shopping);

  // ログは追加のみ。「全消去」で空にされたときだけ削除する
  const known = new Set(prev.logs.map((l) => l.id));
  next.logs.filter((l) => !known.has(l.id)).forEach((l) => jobs.push(db.doc(`logs/${l.id}`).set(clean(l))));
  if (next.logs.length === 0) prev.logs.forEach((l) => jobs.push(db.doc(`logs/${l.id}`).delete()));
  await Promise.all(jobs);
}

export function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

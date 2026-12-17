"use client";
import { hasSupabase, supabase } from "./supabase";
import type { Dispatch, DispatchInput, Worker, WorkerInput } from "./types";
import { newId } from "./utils";
import { DEMO, demoSeed } from "./demo";

/**
 * データアクセス層。Supabase の環境変数があれば Supabase、無ければ localStorage（お試しモード）。
 * 元画像・PDF は保存しない（解析結果のテキストのみ保存）。
 */

const LS_D = "gm.dispatches.v1";
const LS_W = "gm.workers.v1";
const EVT = "gm:changed";

/** localStorage が使えない環境（サンドボックス等）ではメモリに退避 */
const mem = new Map<string, string>();
const store = {
  get(k: string): string | null {
    try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; }
  },
  set(k: string, v: string) {
    try { localStorage.setItem(k, v); } catch { mem.set(k, v); }
  },
};

const LS_SEEDED = "gm.demo.seeded.v1";
/** デモモード: 初回のみサンプルデータを投入 */
export function resetDemo() {
  const s = demoSeed();
  store.set(LS_W, JSON.stringify(s.workers));
  store.set(LS_D, JSON.stringify(s.dispatches));
  store.set(LS_SEEDED, "1");
  notify();
}
function ensureSeed() {
  if (DEMO && !store.get(LS_SEEDED)) resetDemo();
}

function lsRead<T>(key: string): T[] {
  ensureSeed();
  try {
    return JSON.parse(store.get(key) || "[]") as T[];
  } catch {
    return [];
  }
}
function lsWrite<T>(key: string, v: T[]) {
  store.set(key, JSON.stringify(v));
}
function notify() {
  window.dispatchEvent(new Event(EVT));
}
export function onChanged(fn: () => void) {
  window.addEventListener(EVT, fn);
  return () => window.removeEventListener(EVT, fn);
}

export const storageMode: "supabase" | "local" = hasSupabase ? "supabase" : "local";

function fail(e: { message: string } | null) {
  if (e) throw new Error(e.message);
}

// ---------- dispatches ----------
export async function listDispatches(): Promise<Dispatch[]> {
  if (hasSupabase) {
    const { data, error } = await supabase()
      .from("dispatches")
      .select("*")
      .order("work_date", { ascending: true, nullsFirst: false });
    fail(error);
    return (data ?? []) as Dispatch[];
  }
  return lsRead<Dispatch>(LS_D).sort((a, b) => {
    if (!a.work_date) return 1;
    if (!b.work_date) return -1;
    return a.work_date.localeCompare(b.work_date);
  });
}

export async function getDispatch(id: string): Promise<Dispatch | null> {
  if (hasSupabase) {
    const { data, error } = await supabase().from("dispatches").select("*").eq("id", id).maybeSingle();
    fail(error);
    return (data as Dispatch) ?? null;
  }
  return lsRead<Dispatch>(LS_D).find((d) => d.id === id) ?? null;
}

export async function createDispatch(input: DispatchInput): Promise<Dispatch> {
  if (hasSupabase) {
    const { data, error } = await supabase().from("dispatches").insert(input).select().single();
    fail(error);
    notify();
    return data as Dispatch;
  }
  const now = new Date().toISOString();
  const row: Dispatch = { ...input, id: newId(), created_at: now, updated_at: now };
  lsWrite(LS_D, [...lsRead<Dispatch>(LS_D), row]);
  notify();
  return row;
}

export async function updateDispatch(id: string, patch: Partial<DispatchInput>): Promise<void> {
  const updated_at = new Date().toISOString();
  if (hasSupabase) {
    const { error } = await supabase().from("dispatches").update({ ...patch, updated_at }).eq("id", id);
    fail(error);
  } else {
    lsWrite(
      LS_D,
      lsRead<Dispatch>(LS_D).map((d) => (d.id === id ? { ...d, ...patch, updated_at } : d)),
    );
  }
  notify();
}

export async function deleteDispatch(id: string): Promise<void> {
  if (hasSupabase) {
    const { error } = await supabase().from("dispatches").delete().eq("id", id);
    fail(error);
  } else {
    lsWrite(
      LS_D,
      lsRead<Dispatch>(LS_D).filter((d) => d.id !== id),
    );
  }
  notify();
}

// ---------- workers ----------
export async function listWorkers(): Promise<Worker[]> {
  if (hasSupabase) {
    const { data, error } = await supabase().from("workers").select("*").order("created_at", { ascending: true });
    fail(error);
    return (data ?? []) as Worker[];
  }
  return lsRead<Worker>(LS_W);
}

export async function createWorker(input: WorkerInput): Promise<Worker> {
  if (hasSupabase) {
    const { data, error } = await supabase().from("workers").insert(input).select().single();
    fail(error);
    notify();
    return data as Worker;
  }
  const row: Worker = { ...input, id: newId(), created_at: new Date().toISOString() };
  lsWrite(LS_W, [...lsRead<Worker>(LS_W), row]);
  notify();
  return row;
}

export async function updateWorker(id: string, patch: Partial<WorkerInput>): Promise<void> {
  if (hasSupabase) {
    const { error } = await supabase().from("workers").update(patch).eq("id", id);
    fail(error);
  } else {
    lsWrite(
      LS_W,
      lsRead<Worker>(LS_W).map((w) => (w.id === id ? { ...w, ...patch } : w)),
    );
  }
  notify();
}

export async function deleteWorker(id: string): Promise<void> {
  // 手配案件に割り当て済みの場合は外す
  const ds = await listDispatches();
  for (const d of ds.filter((d) => d.assigned_worker_ids.includes(id))) {
    await updateDispatch(d.id, { assigned_worker_ids: d.assigned_worker_ids.filter((x) => x !== id) });
  }
  if (hasSupabase) {
    const { error } = await supabase().from("workers").delete().eq("id", id);
    fail(error);
  } else {
    lsWrite(
      LS_W,
      lsRead<Worker>(LS_W).filter((w) => w.id !== id),
    );
  }
  notify();
}

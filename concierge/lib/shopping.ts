import { createClient } from "@supabase/supabase-js";
import { cfg } from "./env";
import type { ShoppingItem } from "./types";

/**
 * 既存の冷蔵庫アプリの `shopping_items`（id, name, quantity, unit, store, done, bought_at ...）を利用。
 * テーブル名は SHOPPING_TABLE で変更可。購入済みフラグのカラム名は `done`。
 */
const client = () => {
  const c = cfg();
  return c.supabaseUrl && c.supabaseKey ? createClient(c.supabaseUrl, c.supabaseKey, { auth: { persistSession: false } }) : null;
};
export const shoppingConfigured = () => !!client();

export async function listUnpurchased(): Promise<ShoppingItem[]> {
  const sb = client();
  if (!sb) return [];
  const { data, error } = await sb.from(cfg().shoppingTable).select("*").eq("done", false).order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: any) => ({
    id: String(r.id),
    name: r.name,
    quantity: r.quantity ?? 1,
    unit: r.unit ?? "個",
    note: r.store ? `${r.store}で購入予定` : undefined,
    done: false,
  }));
}

export async function setPurchased(id: string, done: boolean): Promise<void> {
  const sb = client();
  if (!sb) throw new Error("supabase not configured");
  const { error } = await sb
    .from(cfg().shoppingTable)
    .update({ done, bought_at: done ? new Date().toISOString() : null, bought_by: done ? "concierge" : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

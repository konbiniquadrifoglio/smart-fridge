import { DEMO } from "./demo";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const hasSupabase = !DEMO && Boolean(url && key);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!url || !key) throw new Error("Supabase の環境変数が未設定です");
  if (!client) client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

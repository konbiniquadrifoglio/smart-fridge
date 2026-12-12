/**
 * 実行時の接続設定（ビルドにキーを埋め込まないため、各端末のlocalStorageに保存する）。
 * 家族用リンク（#cfg=...）を開くと自動で取り込まれる。
 * Next.js版は NEXT_PUBLIC_SUPABASE_* の環境変数も使える。
 */
export interface Config {
  supabaseUrl: string;
  supabaseKey: string;
  geminiKey: string;
}

const KEY = "sf:config";
let hashChecked = false;

const envConfig = (): Config => ({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  geminiKey: "",
});

function clean(c: Partial<Config>): Config {
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return { supabaseUrl: t(c.supabaseUrl).replace(/\/+$/, ""), supabaseKey: t(c.supabaseKey), geminiKey: t(c.geminiKey) };
}

export function saveConfig(c: Partial<Config>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(clean(c)));
  } catch {}
}

/** 家族用リンクの #cfg=... を取り込み、アドレスバーからは消す */
function importFromHash() {
  try {
    const m = /^#cfg=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (!m) return;
    const json = decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))));
    saveConfig(JSON.parse(json));
    history.replaceState(null, "", location.pathname + location.search);
  } catch {}
}

export function getConfig(): Config {
  if (!hashChecked && typeof window !== "undefined") {
    hashChecked = true;
    importFromHash();
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const c = clean(JSON.parse(raw));
      const env = envConfig();
      return { ...c, supabaseUrl: c.supabaseUrl || env.supabaseUrl, supabaseKey: c.supabaseKey || env.supabaseKey };
    }
  } catch {}
  return envConfig();
}

/** 貼り付けられた家族用リンク（または #cfg=… の部分）から設定を取り込む。成功なら true */
export function importFromText(text: string): boolean {
  try {
    const m = /cfg=([A-Za-z0-9_-]+)/.exec(text);
    if (!m) return false;
    const json = decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))));
    const c = JSON.parse(json);
    if (!c || typeof c.supabaseUrl !== "string") return false;
    saveConfig(c);
    return true;
  } catch {
    return false;
  }
}

/** 家族に送るリンク（この端末の設定を含む） */
export function shareLink(c: Config): string {
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(c)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${location.origin}${location.pathname}#cfg=${b64}`;
}

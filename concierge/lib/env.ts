// 実行時に環境変数を読む（ビルド時に固定されないよう関数にしている）
export function cfg() {
  const e = process.env;
  return {
    appUrl: e.APP_URL,
    sessionSecret: e.SESSION_SECRET || e.GOOGLE_CLIENT_SECRET || "",
    webhookSecret: e.WEBHOOK_SECRET || "",
    googleClientId: e.GOOGLE_CLIENT_ID || "",
    googleClientSecret: e.GOOGLE_CLIENT_SECRET || "",
    googleRefreshToken: e.GOOGLE_REFRESH_TOKEN || "",
    mapsKey: e.GOOGLE_MAPS_API_KEY || "",
    geminiKey: e.GEMINI_API_KEY || "",
    geminiModel: e.GEMINI_MODEL || "gemini-2.5-flash",
    supabaseUrl: e.NEXT_PUBLIC_SUPABASE_URL || "",
    supabaseKey: e.SUPABASE_SERVICE_ROLE_KEY || e.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    shoppingTable: e.SHOPPING_TABLE || "shopping_items",
    demoNow: e.DEMO_NOW || "13:10",
  };
}

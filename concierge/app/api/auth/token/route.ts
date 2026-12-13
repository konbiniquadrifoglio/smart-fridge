import { NextResponse } from "next/server";
import { sessionRefreshToken } from "@/lib/session";

export const dynamic = "force-dynamic";

/** ログイン中の本人だけが、Webhook用に GOOGLE_REFRESH_TOKEN へ設定する値を確認できる */
export async function GET() {
  const rt = await sessionRefreshToken();
  if (!rt) return NextResponse.json({ error: "not connected" }, { status: 401 });
  return NextResponse.json({ refresh_token: rt }, { headers: { "Cache-Control": "no-store" } });
}

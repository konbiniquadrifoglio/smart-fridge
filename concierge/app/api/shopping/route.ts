import { NextRequest, NextResponse } from "next/server";
import { setPurchased, shoppingConfigured } from "@/lib/shopping";

export const dynamic = "force-dynamic";

/** チェックボックス → Supabase の done を更新 */
export async function POST(req: NextRequest) {
  const { id, done } = (await req.json().catch(() => ({}))) as { id?: string; done?: boolean };
  if (!id || typeof done !== "boolean") return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (!shoppingConfigured()) return NextResponse.json({ ok: true, demo: true });
  try {
    await setPurchased(id, done);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

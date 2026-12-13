import { NextRequest, NextResponse } from "next/server";
import { geminiJson } from "@/lib/gemini";
import { SPOTS } from "@/lib/scenario";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** 駅周辺の観光地・スポットをGeminiで検索。キー未設定なら available:false を返す（画面側でAI検索欄を隠す） */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { station?: string; place?: string; q?: string } | null;
  // デモは駅名（SPOTSにある駅）。Google連携中は現在地周辺の地名（place）で検索する
  const st = b?.station && b.station in SPOTS ? b.station : typeof b?.place === "string" && b.place.trim() ? b.place.trim().slice(0, 40).replace(/[「」"]/g, "") : null;
  if (!st || typeof b?.q !== "string") return NextResponse.json({ available: false, items: [] }, { status: 400 });
  const j = (await geminiJson(`日本の「${st in SPOTS ? `${st}駅` : st}」周辺で、次の依頼に合う実在のスポットを3〜4件、JSONのみで返してください。依頼: 「${b.q.slice(0, 100).replace(/[「」]/g, "")}」
形式: [{"n":"名称","how":"徒歩約N分","stay":滞在の目安(分・整数),"d":"20〜40字の説明","c":"観光|グルメ|カフェ|買い物"}]
徒歩は駅から現実的な距離のものに限り、確信が持てない店は出さないこと。`)) as unknown;
  if (j == null) return NextResponse.json({ available: false, items: [] });
  const items = (Array.isArray(j) ? j : [])
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && typeof (x as { n?: unknown }).n === "string")
    .slice(0, 5)
    .map((x) => ({ n: String(x.n).slice(0, 40), how: String(x.how ?? "").slice(0, 40), stay: Math.max(10, Math.min(180, Math.round(Number(x.stay) || 60))), d: String(x.d ?? "").slice(0, 80), c: String(x.c ?? "観光") }));
  return NextResponse.json({ available: true, items });
}

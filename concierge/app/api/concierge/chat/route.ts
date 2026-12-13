import { NextRequest, NextResponse } from "next/server";
import { geminiJson } from "@/lib/gemini";
import { allSpots, hm, sched, sanitizeActions, type PlanState } from "@/lib/planner";
import { NAMES } from "@/lib/scenario";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const validPlan = (p: unknown): p is PlanState => {
  const s = p as PlanState;
  return !!s && Array.isArray(s.plays) && s.plays.length < 20 && s.plays.every((x) => typeof x.n === "string" && typeof x.stay === "number" && typeof x.st === "string") && !!s.pins && !!s.lunchBase && typeof s.lunchEnd === "number";
};

/** 発言を「アプリの操作(actions)」に変換する。Gemini未設定・失敗時は null を返し、クライアントが簡易解釈にフォールバックする */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { text?: string; plan?: unknown; live?: { summary?: unknown; spots?: unknown } } | null;
  if (b && typeof b.text === "string" && b.live && typeof b.live.summary === "string") {
    // Googleカレンダー連携中: 実際の予定名・スポット名を使って操作に変換
    const spots = (Array.isArray(b.live.spots) ? b.live.spots : []).filter((x): x is string => typeof x === "string").slice(0, 30);
    const j = (await geminiJson(`あなたは外出プランアプリの「コンシェルジュ」です。ユーザーの発言を、アプリの操作(actions)に変換してください。
現在の状態: ${b.live.summary.slice(0, 1200)}
actions の type: set_home_by {time:"HH:MM"} / clear_home_by / pin {id} / unpin {id} / pin_all / unpin_all / add_spot {name} / remove_spot {name} / suggest_spots（もっと遊びたい・時間に余裕がある時）
id は上の予定の括弧内のid。add_spot の name は次のいずれか: ${spots.join("、") || "（候補なし）"}
発言: 「${b.text.slice(0, 200).replace(/[「」]/g, "")}」
JSONのみで返す: {"understood":"何をしたいと理解したかを一文で","actions":[...]}。意図が分からないときは actions を空にし、understood に聞き返しを書く。`)) as { understood?: unknown; actions?: unknown } | null;
    if (!j || typeof j.understood !== "string") return NextResponse.json(null);
    return NextResponse.json({ understood: j.understood.slice(0, 200), actions: sanitizeActions(j.actions) });
  }
  if (!b || typeof b.text !== "string" || !validPlan(b.plan)) return NextResponse.json(null, { status: 400 });
  const s = b.plan, S = sched(s);
  const prompt = `あなたは外出プランアプリの「コンシェルジュ」です。ユーザーの発言を、アプリの操作(actions)に変換してください。
現在の状態: 帰宅予定 ${hm(S.home)} / 帰宅の希望 ${s.homeBy == null ? "なし" : hm(s.homeBy)} / 固定: ${Object.keys(NAMES).map((k) => NAMES[k] + (s.pins[k] ? "📌" : "(固定なし)")).join("、")} / 遊び先: ${s.plays.map((p) => p.n).join("、") || "なし"} / ランチ ${s.lunchSkip ? "省略中" : "11:00〜" + hm(s.lunchEnd)}
actions の type: set_home_by {time:"HH:MM"} / clear_home_by / pin {id} / unpin {id} / pin_all / unpin_all / add_spot {name} / remove_spot {name} / skip_lunch / restore_lunch / suggest_spots（もっと遊びたい・時間に余裕がある時）
id は lunch | meeting | dinner。add_spot の name は次のいずれか: ${allSpots().map((x) => x.n).join("、")}
発言: 「${b.text.slice(0, 200).replace(/[「」]/g, "")}」
JSONのみで返す: {"understood":"何をしたいと理解したかを一文で","actions":[...]}。意図が分からないときは actions を空にし、understood に聞き返しを書く。`;
  const j = (await geminiJson(prompt)) as { understood?: unknown; actions?: unknown } | null;
  if (!j || typeof j.understood !== "string") return NextResponse.json(null);
  return NextResponse.json({ understood: j.understood.slice(0, 200), actions: sanitizeActions(j.actions) });
}

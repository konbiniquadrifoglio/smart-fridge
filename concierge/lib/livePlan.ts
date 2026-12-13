import { hm } from "./planner";

/** 実際のGoogleカレンダーの予定向けの計画ロジック。時刻はすべて「その日の0時からの分」(JST) */
export interface LEvt { id: string; title: string; start: number; end: number; location?: string; leaveAt?: number; leaveNote?: string }
export interface LPlay { n: string; how: string; stay: number; stay0?: number; walk: number }
export interface LiveState {
  day: string;
  pins: Record<string, boolean>; // 未設定は「固定」扱い（動かさない）
  homeBy: number | null;
  plays: LPlay[];
  // 以下は再編成の結果（毎回、元の予定から計算し直す）
  cut: Record<string, number>; // 固定なしの予定を早めに切り上げる分
  skipped: string[]; // 固定なしで、見送る想定の予定
}
export interface LCtx { evts: LEvt[]; now: number; homeTravel: number; cands: (LPlay & { st?: string })[] }
export const initialLive = (day: string): LiveState => ({ day, pins: {}, homeBy: null, plays: [], cut: {}, skipped: [] });
export const isPinned = (s: LiveState, id: string) => s.pins[id] !== false;

export type LItem =
  | { k: string; ty: "ev"; t: number; end: number; ev: LEvt; trimmed: number; skipped: boolean }
  | { k: string; ty: "leave"; t: number; ev: LEvt }
  | { k: string; ty: "play"; t: number; end: number; i: number; p: LPlay };
export interface Layout { items: LItem[]; homeAt: number; unplaced: number[] }

export function layout(c: LCtx, s: LiveState): Layout {
  const evs = c.evts.filter((e) => !s.skipped.includes(e.id)).sort((a, b) => a.start - b.start);
  const effEnd = (e: LEvt) => e.end - (s.cut[e.id] || 0);
  const gaps: { st: number; en: number; cur: number }[] = [];
  let cur = c.now;
  for (const e of evs) { if (e.start > cur) gaps.push({ st: cur, en: e.start, cur }); cur = Math.max(cur, effEnd(e)); }
  gaps.push({ st: cur, en: Infinity, cur });
  const items: LItem[] = [];
  c.evts.forEach((e) => {
    const sk = s.skipped.includes(e.id);
    items.push({ k: "lev-" + e.id, ty: "ev", t: e.start, end: effEnd(e), ev: e, trimmed: s.cut[e.id] || 0, skipped: sk });
    if (e.leaveAt != null && !sk) items.push({ k: "lleave-" + e.id, ty: "leave", t: e.leaveAt, ev: e });
  });
  const unplaced: number[] = [];
  s.plays.forEach((p, i) => {
    for (const g of gaps) {
      const t0 = g.cur + p.walk, t1 = t0 + p.stay;
      if (g.en === Infinity || t1 + Math.max(p.walk, 10) <= g.en) { g.cur = t1; items.push({ k: "lplay-" + i, ty: "play", t: t0, end: t1, i, p }); return; }
    }
    unplaced.push(i);
  });
  items.sort((a, b) => a.t - b.t || (a.ty === "leave" ? -1 : 1));
  const ends = items.filter((x) => x.ty !== "leave" && !(x.ty === "ev" && x.skipped)).map((x) => (x as { end: number }).end);
  const last = ends.length ? Math.max(...ends) : c.now;
  return { items, homeAt: Math.max(last, c.now) + c.homeTravel, unplaced };
}

export interface LReorg { ok: boolean; st: LiveState; log: string[]; homeAt: number; dropped: string[] }
/** ①遊び先の滞在を短縮 ②固定なしの予定を早めに切り上げる想定 ③遊び先を外す ④固定なしの予定を見送る想定 の順に調整 */
export function reorganizeLive(c: LCtx, base: LiveState): LReorg {
  const P = base.plays.map((x) => ({ ...x, stay0: x.stay0 || x.stay, stay: x.stay0 || x.stay }));
  const cut: Record<string, number> = {}, skipped: string[] = [], dropped: string[] = [];
  const dl = base.homeBy ?? Infinity;
  const st = (): LiveState => ({ ...base, plays: P, cut, skipped });
  const bad = () => { const L = layout(c, st()); return L.homeAt > dl || L.unplaced.length > 0; };
  const free = c.evts.filter((e) => !isPinned(base, e.id)).sort((a, b) => b.end - a.end);
  if (bad()) {
    for (let i = P.length - 1; i >= 0 && bad(); i--) { const min = Math.max(15, Math.round(P[i].stay0! / 2 / 5) * 5); while (P[i].stay > min && bad()) P[i].stay = Math.max(min, P[i].stay - 5); }
    for (const e of free) { const max = Math.floor(Math.max(0, (e.end - e.start - 15)) / 2 / 5) * 5; while (bad() && (cut[e.id] || 0) < max) cut[e.id] = (cut[e.id] || 0) + 5; }
    // 遊び先は、外すことで帰宅が早まる（または入りきらない）ときだけ外す
    while (bad() && P.length) {
      const b = layout(c, st());
      const last = P.pop()!;
      const a = layout(c, st());
      if (a.homeAt >= b.homeAt && b.unplaced.length === 0) { P.push(last); break; }
      dropped.push(last.n);
    }
    for (const e of free) { if (!bad()) break; delete cut[e.id]; skipped.push(e.id); }
  }
  const log: string[] = [];
  P.forEach((x) => { if (x.stay < x.stay0!) log.push(`${x.n}の滞在を${x.stay0}分 → ${x.stay}分に短縮`); });
  Object.entries(cut).forEach(([id, m]) => { if (m > 0) log.push(`「${c.evts.find((e) => e.id === id)?.title}」を${m}分早めに切り上げる想定`); });
  skipped.forEach((id) => log.push(`「${c.evts.find((e) => e.id === id)?.title}」は見送り（固定なし）`));
  dropped.forEach((n) => log.push(`${n}を外す`));
  return { ok: !bad(), st: st(), log, homeAt: layout(c, st()).homeAt, dropped };
}
const earliest = (c: LCtx, s: LiveState) => Math.max(c.now, ...c.evts.filter((e) => isPinned(s, e.id)).map((e) => e.end)) + c.homeTravel;

export interface LAct { ok: boolean; lines: string[]; hl?: string[]; chips?: LPlay[]; state: LiveState; changed?: boolean }
const fail = (s: LiveState, ...lines: string[]): LAct => ({ ok: false, lines, state: s });
const findEvt = (c: LCtx, key: string) => c.evts.find((e) => e.id === key) || c.evts.find((e) => key && (e.title.includes(key) || key.includes(e.title)));
const clampT = (v: number) => Math.max(c0, Math.min(23 * 60 + 30, v));
const c0 = 6 * 60;
function parseT(v: string): number | null { const m = /(\d{1,2})\s*(?::|時)\s*(\d{2}|半)?/.exec(String(v)); return m ? clampT(+m[1] * 60 + (m[2] === "半" ? 30 : +(m[2] || 0))) : null; }
const adopt = (r: LReorg): LiveState => r.st;
export const whyLive = (c: LCtx, s: LiveState) => (s.homeBy != null ? `希望の帰宅時刻（${hm(s.homeBy)}）を過ぎます` : "固定した予定に間に合いません");

export function setHomeByLive(c: LCtx, s: LiveState, v: number | null): LAct {
  if (v == null) { const r = reorganizeLive(c, { ...s, homeBy: null }); return { ok: true, changed: true, state: r.st, lines: ["帰宅時刻の希望を解除しました", ...r.log], hl: ["home2"] }; }
  const r = reorganizeLive(c, { ...s, homeBy: v });
  if (!r.ok) return fail(s, `${hm(v)}までに帰るのは難しいです。最短でも ${hm(earliest(c, s))} 頃に着く計算です（固定した予定が終わるのが遅いため。固定を外すと見送り候補にできます）。`);
  return { ok: true, changed: true, state: r.st, hl: ["home2", ...r.st.plays.map((_, i) => "lplay-" + i)], lines: [`帰宅は ${hm(v)} までに設定（今のルートだと ${hm(r.homeAt)} 頃に着く目安です）`, ...(r.log.length ? ["予定を再編成:", ...r.log.map((x) => "・" + x)] : ["予定の変更は不要です"])] };
}
export function addPlayLive(c: LCtx, s: LiveState, item: LPlay): LAct {
  if (s.plays.some((p) => p.n === item.n)) return fail(s, `${item.n}はすでに追加済みです`);
  const next = { ...s, plays: [...s.plays, { ...item, stay0: item.stay }] };
  const r = reorganizeLive(c, next);
  if (r.ok && r.st.plays.some((p) => p.n === item.n)) {
    const L = layout(c, r.st); const i = r.st.plays.findIndex((p) => p.n === item.n); const it = L.items.find((x) => x.ty === "play" && x.i === i);
    return { ok: true, changed: true, state: r.st, hl: ["lplay-" + i, "home2"], lines: [`${item.n}を追加${it ? `（${hm(it.t)}〜${hm((it as { end: number }).end)}）` : ""}`, ...r.log.map((x) => "・" + x), `帰宅は ${hm(r.homeAt)} 頃の目安`] };
  }
  const why = s.homeBy != null ? "希望の帰宅時刻を過ぎるか、予定の隙間に入りません" : "固定した予定の隙間に入りません";
  return fail(s, `${item.n}（滞在${item.stay}分）は、${why}。滞在を短くしても間に合いません。他の遊び先を外すか、予定の固定を外してください。`);
}
export function removePlayLive(c: LCtx, s: LiveState, i: number): LAct {
  const gone = s.plays[i]; if (!gone) return fail(s, "その遊び先は見つかりません");
  const r = reorganizeLive(c, { ...s, plays: s.plays.filter((_, j) => j !== i) });
  return { ok: true, changed: true, state: r.ok ? r.st : { ...s, plays: s.plays.filter((_, j) => j !== i) }, hl: ["home2"], lines: [`${gone.n}を外しました`, ...r.log.map((x) => "・" + x)] };
}
export function setPinLive(c: LCtx, s: LiveState, key: string, val: boolean): LAct {
  const e = findEvt(c, key); if (!e) return fail(s, "どの予定か分かりませんでした");
  if (isPinned(s, e.id) === val) return { ok: true, lines: [`「${e.title}」はすでに${val ? "固定" : "固定なし"}です`], state: s };
  const next = { ...s, pins: { ...s.pins, [e.id]: val } };
  const r = reorganizeLive(c, next);
  if (val && !r.ok) return fail(s, `「${e.title}」を固定できません。固定すると、できる限り調整しても帰宅は${hm(r.homeAt)}頃になり、${whyLive(c, next)}。遊び先を外すか、帰宅の希望を変えてください。`);
  return { ok: true, changed: true, state: r.ok ? r.st : next, hl: [], lines: [`「${e.title}」を${val ? "📌固定しました" : "固定なしにしました"}`, ...(r.ok ? r.log.map((x) => "・" + x) : [])] };
}

export function doLive(c: LCtx, s: LiveState, a: { type: string; [k: string]: unknown }): LAct {
  const str = (k: string) => (typeof a[k] === "string" ? (a[k] as string) : "");
  switch (a.type) {
    case "set_home_by": { const t = parseT(str("time")); return t == null ? fail(s, "帰宅時刻を読み取れませんでした") : setHomeByLive(c, s, t); }
    case "clear_home_by": return setHomeByLive(c, s, null);
    case "pin": return setPinLive(c, s, str("id"), true);
    case "unpin": return setPinLive(c, s, str("id"), false);
    case "pin_all": case "unpin_all": {
      const on = a.type === "pin_all"; let cur = s; const lines: string[] = []; let ok = true, changed = false;
      for (const e of c.evts) { const r = setPinLive(c, cur, e.id, on); cur = r.state; changed = changed || !!r.changed; lines.push(...(on ? r.lines : r.lines.filter((l) => !l.startsWith("・")))); ok = ok && r.ok; }
      return { ok: on ? ok : true, lines: lines.length ? lines : ["今日の予定がありません"], state: cur, changed };
    }
    case "add_spot": { const n = str("name"); const x = c.cands.find((y) => y.n === n) || c.cands.find((y) => n && (y.n.includes(n) || n.includes(y.n))); return x ? addPlayLive(c, s, { n: x.n, how: x.how, stay: x.stay, walk: x.walk }) : fail(s, `「${n}」は候補にありません。スポットタブで探せます`); }
    case "remove_spot": { const n = str("name"); const i = s.plays.findIndex((p) => n && (p.n.includes(n) || n.includes(p.n))); return i < 0 ? fail(s, `「${n}」は追加されていません`) : removePlayLive(c, s, i); }
    case "suggest_spots": {
      const L = layout(c, s); const slack = s.homeBy == null ? null : s.homeBy - L.homeAt;
      const f = c.cands.filter((x) => !s.plays.some((p) => p.n === x.n)).filter((x) => { const r = reorganizeLive(c, { ...s, plays: [...s.plays, { n: x.n, how: x.how, stay: x.stay, walk: x.walk, stay0: x.stay }] }); return r.ok && r.log.length === 0 && r.st.plays.some((p) => p.n === x.n); }).slice(0, 3);
      return { ok: true, state: s, lines: [slack == null ? `今のルートだと ${hm(L.homeAt)} 頃に帰宅の目安です` : `今のルートだと ${hm(L.homeAt)} 頃に帰宅（希望まで あと${slack}分の余裕）`, f.length ? "今から追加できそうな場所:" : "今の条件で追加できそうな場所はありません"], chips: f.map((x) => ({ n: x.n, how: x.how, stay: x.stay, walk: x.walk })) };
    }
  }
  return fail(s, "この操作は、カレンダー連携中はまだ使えません");
}

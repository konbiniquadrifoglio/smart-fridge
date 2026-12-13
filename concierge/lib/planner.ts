import { CAL_LUNCH, DEST_ST, FIX, HOME_ST, LUNCH, LUNCH_END0, LUNCH_SKIP_END, LUNCH_START, NAMES, PIN_IDS, SPOTS, type Spot0 } from "./scenario";

export const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;

export interface Play { n: string; how: string; stay: number; stay0?: number; st: string }
export interface PlanState {
  plays: Play[];
  pins: Record<string, boolean>;
  homeBy: number | null;
  lunchBase: { end: number; skip: boolean };
  lunchEnd: number;
  lunchSkip: boolean;
  sel: number;
}
export const initialPlan = (): PlanState => ({
  plays: [], pins: { lunch: true, meeting: true, dinner: true }, homeBy: null,
  lunchBase: { end: LUNCH_END0, skip: false }, lunchEnd: LUNCH_END0, lunchSkip: false, sel: 0,
});

const ceil10 = (m: number) => Math.ceil(m / 10) * 10;
const walkMin = (p: { how?: string }) => { const m = /(\d+)\s*分/.exec(p.how || ""); return m ? Math.min(40, +m[1]) : 10; };
export const eff = (s: Pick<PlanState, "lunchSkip" | "lunchEnd">) => (s.lunchSkip ? LUNCH_SKIP_END : s.lunchEnd);

export interface Placed extends Play { w: number; tr: number; ps: number; pe: number }
export interface Sched { dai: Placed[]; hik: Placed[]; ret: number; arr: number; home: number; lastA: number; lastB: number }

/** 追加順に遊び先を並べ、徒歩・滞在から帰りの電車と帰宅時刻を求める（電車は10分おきと仮定） */
export function schedule(list: Play[], le: number): Sched {
  const dai = list.filter((x) => x.st !== HOME_ST), hik = list.filter((x) => x.st === HOME_ST);
  const seq = (items: Play[], t0: number) => {
    let t = t0, prev = 0;
    const out = items.map((x, i) => { const w = walkMin(x); const tr = i === 0 ? w : Math.max(5, Math.ceil((prev + w) / 2)); t += tr; const o = { ...x, w, tr, ps: t, pe: t + x.stay }; t += x.stay; prev = w; return o; });
    return { out, t, last: prev };
  };
  const A = seq(dai, le);
  const ret = dai.length ? ceil10(A.t + A.last) : ceil10(le);
  const arr = ret + 50;
  const B = seq(hik, arr);
  const home = hik.length ? B.t + B.last + 20 : arr + 20;
  return { dai: A.out, hik: B.out, ret, arr, home, lastA: A.last, lastB: B.last };
}
export const sched = (s: PlanState) => schedule(s.plays, eff(s));

export interface Why { kind: "home" | "fix"; label: string; t: number }
/** 帰宅の期限 = 希望の帰宅時刻 と、固定した予定の10分前 のうち早いほう */
export function deadline(pn: Record<string, boolean>, hb: number | null): { d: number; why: Why | null } {
  let d = Infinity, why: Why | null = null;
  if (hb != null) { d = hb; why = { kind: "home", label: "希望の帰宅時刻", t: hb }; }
  FIX.forEach((f) => { if (pn[f.id] && f.t - 10 < d) { d = f.t - 10; why = { kind: "fix", label: f.label, t: f.t }; } });
  return { d, why };
}
export const whyText = (w: Why | null) => (!w ? "" : w.kind === "home" ? `希望の帰宅時刻（${hm(w.t)}）を過ぎます` : `📌固定の「${w.label}」（${hm(w.t)}）に間に合いません`);

export interface Reorg { ok: boolean; P: Play[]; le: number; sk: boolean; log: string[]; home: number; dropped: string[] }
/** ①滞在を短縮 ②（固定なしなら）ランチを短縮 ③遊び先を外す ④（固定なしなら）ランチを省略 の順に調整 */
export function reorganize(list: Play[], pn: Record<string, boolean>, hb: number | null, base: { end: number; skip: boolean }): Reorg {
  const P = list.map((x) => ({ ...x, stay0: x.stay0 || x.stay, stay: x.stay0 || x.stay }));
  let le = base.end, sk = base.skip;
  const dl = deadline(pn, hb).d, dropped: string[] = [];
  const H = () => schedule(P, sk ? LUNCH_SKIP_END : le).home;
  if (H() > dl) {
    for (let i = P.length - 1; i >= 0 && H() > dl; i--) { const min = Math.max(20, Math.round(P[i].stay0! / 2 / 5) * 5); while (P[i].stay > min && H() > dl) P[i].stay = Math.max(min, P[i].stay - 5); }
    if (!pn.lunch && !sk) while (le > LUNCH_START + 20 && H() > dl) le = Math.max(LUNCH_START + 20, le - 10);
    while (H() > dl && P.length) dropped.push(P.pop()!.n);
    if (!pn.lunch && !sk && H() > dl) sk = true;
  }
  const log: string[] = [];
  P.forEach((x) => { if (x.stay < x.stay0!) log.push(`${x.n}の滞在を${x.stay0}分 → ${x.stay}分に短縮`); });
  if (sk && !base.skip) log.push("ランチを省略"); else if (!sk && le < base.end) log.push(`ランチを${hm(le)}までに短縮`);
  dropped.forEach((n) => log.push(`${n}を外す`));
  return { ok: H() <= dl, P, le, sk, log, home: H(), dropped };
}

export const earliest = (s: PlanState) => schedule([], s.pins.lunch ? s.lunchBase.end : LUNCH_SKIP_END).home;
const adopt = (s: PlanState, r: Reorg): PlanState => ({ ...s, plays: r.P, lunchEnd: r.le, lunchSkip: r.sk });
const rebuild = (s: PlanState) => { const r = reorganize(s.plays, s.pins, s.homeBy, s.lunchBase); return { r, s: r.ok ? adopt(s, r) : s }; };

export interface ActResult { ok: boolean; lines: string[]; hl?: string[]; chips?: Play[]; state: PlanState; changed?: boolean }
const bad = (s: PlanState, ...lines: string[]): ActResult => ({ ok: false, lines, state: s });
const clampT = (v: number) => Math.max(11 * 60, Math.min(23 * 60 + 30, v));
export function parseTime(v: string): number | null {
  const m = /(\d{1,2})\s*(?::|時)\s*(\d{2}|半)?/.exec(String(v));
  return m ? clampT(+m[1] * 60 + (m[2] === "半" ? 30 : +(m[2] || 0))) : null;
}

export function applyHomeBy(s: PlanState, v: number | null): ActResult {
  if (v == null) {
    const n = { ...s, homeBy: null }; const { r, s: n2 } = rebuild(n);
    return { ok: true, lines: ["帰宅時刻の希望を解除しました", ...r.log], hl: ["home2"], state: n2, changed: true };
  }
  const r = reorganize(s.plays, s.pins, v, s.lunchBase);
  if (!r.ok) return bad(s, `${hm(v)}までに帰るのは難しいです。最短でも ${hm(earliest(s))} に着く計算です${s.pins.lunch ? "（ランチを固定しているため。固定を外すと短縮できます）" : ""}。`);
  const b = sched(s);
  const n = adopt({ ...s, homeBy: v }, r);
  const a = sched(n);
  return { ok: true, changed: true, state: n, hl: ["ret", "home2", ...n.plays.map((_, i) => "play-" + i)],
    lines: [`帰宅は ${hm(v)} までに設定（今のルートだと ${hm(a.home)} に着きます）`, ...(r.log.length ? ["ルートを再編成:", ...r.log.map((x) => "・" + x)] : ["ルートの変更は不要です"]), ...(a.ret !== b.ret ? [`帰りの電車 ${hm(b.ret)}発 → ${hm(a.ret)}発`] : [])] };
}
export function tryAddSpot(s: PlanState, item: Play): ActResult {
  if (s.plays.some((p) => p.n === item.n)) return bad(s, `${item.n}はすでに追加済みです`);
  const cand = s.plays.concat([{ ...item, stay0: item.stay }]);
  const r = reorganize(cand, s.pins, s.homeBy, s.lunchBase);
  if (r.ok && r.P.some((x) => x.n === item.n)) {
    const b = sched(s); const n = adopt(s, r); const a = sched(n);
    return { ok: true, changed: true, state: n, hl: ["play-" + (n.plays.length - 1), "ret", "home2"],
      lines: [`${item.n}を追加（遊び先${n.plays.length}件）`, ...r.log.map((x) => "・" + x), `帰りの電車 ${hm(b.ret)}発 → ${hm(a.ret)}発、帰宅 ${hm(b.home)} → ${hm(a.home)}`] };
  }
  const d = schedule(cand.map((x) => ({ ...x })), eff(s)), dl = deadline(s.pins, s.homeBy);
  return bad(s, `${item.n}（滞在${item.stay}分）を入れると、帰りの電車が${hm(d.ret)}発・自宅に着くのは${hm(d.home)}になり、${whyText(dl.why)}。滞在を短くしても間に合いません。他の遊び先を外すか、固定を外してください。`);
}
export function removeSpot(s: PlanState, i: number): ActResult {
  const gone = s.plays[i]; if (!gone) return bad(s, "その遊び先は見つかりません");
  const b = sched(s); const { r, s: n } = rebuild({ ...s, plays: s.plays.filter((_, j) => j !== i) }); const a = sched(n);
  return { ok: true, changed: true, state: n, hl: ["ret", "home2"], lines: [`${gone.n}を外しました`, ...r.log.map((x) => "・" + x), `帰りの電車は ${hm(a.ret)}発、帰宅 ${hm(b.home)} → ${hm(a.home)}`] };
}
export function setPin(s: PlanState, id: string, val: boolean): ActResult {
  if (!NAMES[id]) return bad(s, "どの予定か分かりませんでした");
  if (!!s.pins[id] === val) return { ok: true, lines: [`${NAMES[id]}はすでに${val ? "固定" : "固定なし"}です`], state: s };
  const next = { ...s.pins, [id]: val };
  const r = reorganize(s.plays, next, s.homeBy, s.lunchBase);
  if (val && !r.ok) return bad(s, `${NAMES[id]}を固定できません。固定すると、できる限り短縮しても帰宅は${hm(r.home)}になり、${whyText(deadline(next, s.homeBy).why)}。遊び先を外すか、帰宅の希望を変えてください。`);
  let n: PlanState = { ...s, pins: next }; if (r.ok) n = adopt(n, r);
  return { ok: true, changed: true, state: n, hl: [], lines: [`${NAMES[id]}を${val ? "📌固定しました" : "固定なしにしました"}`, ...r.log.map((x) => "・" + x)] };
}

export interface Cand extends Play { c: string }
export const allSpots = (): (Spot0 & { st: string })[] => Object.entries(SPOTS).flatMap(([st, l]) => l.map((x) => ({ ...x, st })));
const fitting = (s: PlanState) => allSpots().filter((x) => !s.plays.some((p) => p.n === x.n)).filter((x) => {
  const r = reorganize(s.plays.concat([{ n: x.n, how: x.how, stay: x.stay, stay0: x.stay, st: x.st }]), s.pins, s.homeBy, s.lunchBase);
  return r.ok && r.P.some((y) => y.n === x.n) && r.log.length === 0;
});

export type Action =
  | { type: "set_home_by"; time: string } | { type: "clear_home_by" }
  | { type: "pin"; id: string } | { type: "unpin"; id: string } | { type: "pin_all" } | { type: "unpin_all" }
  | { type: "add_spot"; name: string } | { type: "remove_spot"; name: string }
  | { type: "skip_lunch" } | { type: "restore_lunch" } | { type: "suggest_spots" };
export const ACTION_TYPES = ["set_home_by", "clear_home_by", "pin", "unpin", "pin_all", "unpin_all", "add_spot", "remove_spot", "skip_lunch", "restore_lunch", "suggest_spots"];

export function doAction(s: PlanState, a: Action): ActResult {
  switch (a.type) {
    case "set_home_by": { const t = parseTime(a.time); return t == null ? bad(s, "帰宅時刻を読み取れませんでした") : applyHomeBy(s, t); }
    case "clear_home_by": return applyHomeBy(s, null);
    case "pin": return setPin(s, a.id, true);
    case "unpin": return setPin(s, a.id, false);
    case "pin_all": case "unpin_all": {
      const on = a.type === "pin_all"; let cur = s; const lines: string[] = []; let ok = true, changed = false;
      for (const id of PIN_IDS) { const r = setPin(cur, id, on); cur = r.state; changed = changed || !!r.changed; lines.push(...(on ? r.lines : r.lines.filter((l) => !l.startsWith("・")))); ok = ok && r.ok; }
      return { ok: on ? ok : true, lines, state: cur, changed };
    }
    case "add_spot": {
      const x = allSpots().find((y) => y.n === a.name) || allSpots().find((y) => a.name && (y.n.includes(a.name) || a.name.includes(y.n)));
      return x ? tryAddSpot(s, { n: x.n, how: x.how, stay: x.stay, st: x.st }) : bad(s, `「${a.name}」は候補にありません。スポットタブで探せます`);
    }
    case "remove_spot": { const i = s.plays.findIndex((p) => a.name && (p.n.includes(a.name) || a.name.includes(p.n))); return i < 0 ? bad(s, `「${a.name}」は追加されていません`) : removeSpot(s, i); }
    case "skip_lunch": {
      if (s.pins.lunch) return bad(s, "ランチが📌固定されているので省略できません。固定を外してから、もう一度お願いします");
      const { r, s: n } = rebuild({ ...s, lunchBase: { end: s.lunchBase.end, skip: true } });
      return { ok: true, changed: true, state: n, hl: ["ret", "home2"], lines: ["ランチを省略しました", ...r.log.map((x) => "・" + x)] };
    }
    case "restore_lunch": { const { s: n } = rebuild({ ...s, lunchBase: { end: LUNCH_END0, skip: false } }); return { ok: true, changed: true, state: n, hl: ["lunch", "ret", "home2"], lines: ["ランチを元の時間に戻しました"] }; }
    case "suggest_spots": {
      const S = sched(s), dl = deadline(s.pins, s.homeBy), f = fitting(s).slice(0, 3);
      const slack = dl.d === Infinity ? null : dl.d - S.home;
      return { ok: true, state: s, lines: [slack == null ? `今のルートだと ${hm(S.home)} に帰宅です` : `今のルートだと ${hm(S.home)} に帰宅（${dl.why!.kind === "home" ? "希望の時刻" : "固定の予定"}まで あと${slack}分の余裕）`, f.length ? "今から追加できそうな場所:" : "今の条件で追加できそうな場所はありません"], chips: f.map((x) => ({ n: x.n, how: x.how, stay: x.stay, st: x.st })) };
    }
  }
}

/** AIが使えないときの簡易解釈 */
export function parseLocal(t: string): { understood: string; actions: Action[] } {
  const acts: Action[] = [];
  const m = /(\d{1,2})\s*(?::|時)\s*(\d{2}|半)?[^。]*?(まで|には|に).{0,4}帰/.exec(t);
  if (m) acts.push({ type: "set_home_by", time: `${m[1]}:${m[2] === "半" ? "30" : m[2] || "00"}` });
  else if (/帰宅.*(解除|なし)|帰る時間.*(なし|解除)/.test(t)) acts.push({ type: "clear_home_by" });
  if (/ランチ.*(省略|抜き|なし|やめ)/.test(t)) acts.push({ type: "skip_lunch" });
  if (/ランチ.*(戻|元)/.test(t)) acts.push({ type: "restore_lunch" });
  if (/(すべて|全部|全て).*固定.*(外|解除)|固定.*(すべて|全部).*(外|解除)/.test(t)) acts.push({ type: "unpin_all" });
  else if (/(すべて|全部|全て).*固定/.test(t)) acts.push({ type: "pin_all" });
  if (/もっと遊|もう少し遊|時間.*余|遊べ(る|ない)/.test(t)) acts.push({ type: "suggest_spots" });
  return { understood: acts.length ? "内容を読み取りました" : "うまく読み取れませんでした。「18時には帰りたい」「ランチを省略」のように言ってみてください", actions: acts };
}
export const sanitizeActions = (x: unknown): Action[] => (Array.isArray(x) ? x : []).filter((a): a is Action => !!a && typeof a === "object" && ACTION_TYPES.includes((a as { type: string }).type)).slice(0, 4);

// ── 今日の流れ（タイムライン）
export type Node =
  | { ty: "link"; txt: string }
  | { k: string; ty: "home" | "stop" | "spot" | "play" | "fixed"; t: number; main: string; pf?: string; verb?: string; tag?: string; act?: string; end?: number; stay?: number; st?: string; i?: number; pinned?: boolean; tab?: string; hl?: string[] };
export type Flow = Exclude<Node, { ty: "link" }>;
export function flow(s: PlanState): Node[] {
  const S = sched(s);
  const lk = (txt: string): Node => ({ ty: "link", txt });
  const a: Node[] = [
    { k: "home1", ty: "home", t: 9 * 60 + 40, main: "自宅", verb: "出発", tag: `家から${HOME_ST}駅まで徒歩20分`, act: "家を出てください" },
    lk("徒歩20分"),
    { k: "st1", ty: "stop", t: 10 * 60, main: HOME_ST, pf: "1番線", verb: "発", tag: `都営大江戸線 ・ ${DEST_ST}方面`, act: `${HOME_ST}駅 1番線から乗車してください` },
    lk("大江戸線 50分"),
    { k: "arr", ty: "stop", t: 10 * 60 + 50, main: DEST_ST, pf: "2番線", verb: "着", tag: "降りたら1番出口へ（改札に近い前方の車両が便利）" },
    { k: "exit", ty: "stop", t: LUNCH_SKIP_END, main: DEST_ST, pf: "1番出口", verb: "出発", tag: "お店に一番近い出口", act: `${DEST_ST}駅の1番出口を出てください` },
  ];
  if (!s.lunchSkip) a.push(lk("早めの昼食に向かう"), { k: "lunch", ty: "spot", t: LUNCH_START, end: s.lunchEnd, main: LUNCH[s.sel].n, act: `${LUNCH[s.sel].n}に着く時間です` });
  S.dai.forEach((x, i) => {
    const idx = s.plays.findIndex((y) => y.n === x.n);
    a.push(lk(i === 0 ? (s.lunchSkip ? `遊びに行く（徒歩${x.tr}分）` : `食後に遊びに行く（徒歩${x.tr}分）`) : `次の遊び先へ（徒歩${x.tr}分）`), { k: "play-" + idx, ty: "play", i: idx, t: x.ps, main: x.n, tag: x.how, stay: x.stay, st: DEST_ST, act: `${x.n}に着く時間です` });
  });
  a.push(lk(S.dai.length ? `駅へ戻る（徒歩${S.lastA}分）` : "帰宅"));
  a.push({ k: "ret", ty: "stop", t: S.ret, main: DEST_ST, pf: "2番線", verb: "発", tag: `都営大江戸線 ・ ${HOME_ST}方面`, act: `${DEST_ST}駅 2番線から乗車してください` });
  if (S.hik.length) {
    a.push(lk("大江戸線 50分"), { k: "arr2", ty: "stop", t: S.arr, main: HOME_ST, verb: "着", tag: "都営大江戸線" });
    S.hik.forEach((x, i) => {
      const idx = s.plays.findIndex((y) => y.n === x.n);
      a.push(lk(i === 0 ? `寄り道（徒歩${x.tr}分）` : `次の遊び先へ（徒歩${x.tr}分）`), { k: "play-" + idx, ty: "play", i: idx, t: x.ps, main: x.n, tag: x.how, stay: x.stay, st: HOME_ST, act: `${x.n}に着く時間です` });
    });
    a.push(lk(`帰宅（徒歩${S.lastB + 20}分ほど）`));
  } else a.push(lk("帰宅（大江戸線 50分 ＋ 徒歩20分）"));
  a.push({ k: "home2", ty: "home", t: S.home, main: "自宅", verb: "着", tag: s.homeBy != null ? `希望 ${hm(s.homeBy)} まで` : "" });
  FIX.forEach((f) => a.push(lk(f.id === "meeting" ? "自宅で準備" : "夕食まで"), { k: "fx-" + f.id, ty: "fixed", t: f.t, main: f.label, tag: f.where, pinned: !!s.pins[f.id], act: f.id === "meeting" ? "オンライン打合せの予定です（自宅）" : "家族で夕食の予定です（光が丘）", tab: "calendar", hl: ["ev-" + f.id] }));
  return a;
}
export interface Act { t: number; act: string; tab: string; hl: string[] }
export function acts(s: PlanState, unboughtNames: string[]): Act[] {
  const S = sched(s);
  const a: Act[] = (flow(s).filter((x) => x.ty !== "link" && (x as Flow).act) as Flow[]).map((x) => ({ t: x.t, act: x.act!, tab: x.tab || "navi", hl: x.hl || [x.k] }));
  if (unboughtNames.length) a.push({ t: S.arr, act: `${HOME_ST}駅前で買い物（${unboughtNames.join("・")}）をしてください`, tab: "shopping", hl: ["shop"] });
  return a.sort((x, y) => x.t - y.t);
}
export const calLunch = CAL_LUNCH;

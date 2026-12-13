"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useConcierge } from "./ConciergeProvider";
import { acts, doAction, initialPlan, parseLocal, sanitizeActions, sched, tryAddSpot, setPin, removeSpot, applyHomeBy, hm, type Act, type Action, type ActResult, type Play, type PlanState } from "@/lib/planner";
import { addPlayLive, doLive, initialLive, isPinned, layout, removePlayLive, setHomeByLive, setPinLive, type LAct, type LCtx, type LEvt, type LiveState } from "@/lib/livePlan";
import { jstDate, jstMin } from "@/lib/time";
import { START_CLOCK } from "@/lib/scenario";

export interface Chat { q: string; understood: string; lines: { t: string; ok: boolean }[]; chips: Play[]; changed: boolean; hl: string[] }
export interface Msg { where: "hb" | "cal" | "spot"; ok: boolean; text: string; n?: string }
interface Ctx {
  /** デモ（固定シナリオ）で動いているか。Google連携が有効なときは false */
  demo: boolean;
  plan: PlanState;
  /** 実カレンダー連携中の計画（固定・帰宅希望・追加した遊び先） */
  live: LiveState;
  lctx: LCtx;
  /** 帰宅の希望時刻と、いまのルートでの帰宅予定（デモ・実カレンダー共通） */
  homeBy: number | null;
  homeAt: number;
  pinned: (id: string) => boolean;
  /** いまの時刻（分。小数）。デモでは仮想時刻 */
  clock: number;
  shift: (min: number) => void;
  resetClock: () => void;
  nextAct: Act | undefined;
  msg: Msg | null;
  banner: string[] | null;
  closeBanner: () => void;
  chat: Chat | null;
  busy: boolean;
  ask: (text: string, aiOn?: boolean) => Promise<void>;
  canUndo: boolean;
  undo: () => void;
  addSpot: (p: Play) => boolean;
  dropSpot: (i: number) => void;
  togglePin: (id: string) => void;
  addChip: (p: Play) => void;
  changeHomeBy: (delta: number | "set" | "clear") => void;
  pickLunch: (i: number) => void;
  go: (tab: string, keys: string[]) => void;
}
const C = createContext<Ctx | null>(null);
export const usePlan = () => { const v = useContext(C); if (!v) throw new Error("PlanProvider missing"); return v; };
const KEY = "cc-plan-v1";
const LKEY = "cc-live-v1";
const walkOf = (how: string) => { const m = /(\d+)\s*分/.exec(how); return m ? Math.min(40, +m[1]) : 10; };
const STAY: Record<string, number> = { cafe: 40, coworking: 60, supermarket: 15, drugstore: 15 };
const TAB_PATH: Record<string, string> = { home: "/", navi: "/navi", calendar: "/calendar", mail: "/mail", spots: "/spots", shopping: "/shopping" };

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const { data } = useConcierge();
  const router = useRouter();
  const path = usePathname();
  const demo = !data || data.sources.calendar !== "live";
  const [plan, setPlanRaw] = useState<PlanState>(initialPlan);
  const [loaded, setLoaded] = useState(false);
  const [live, setLiveRaw] = useState<LiveState>(() => initialLive(""));
  const [snap, setSnap] = useState<{ plan: PlanState; live: LiveState } | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [banner, setBanner] = useState<string[] | null>(null);
  const [chat, setChat] = useState<Chat | null>(null);
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  const [tick, setTick] = useState(0);
  const t0 = useRef(Date.now());
  const [hl, setHl] = useState<{ keys: string[]; nonce: number; flash: boolean }>({ keys: [], nonce: 0, flash: false });

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null") as { plan?: PlanState; offset?: number } | null;
      if (s?.plan && Array.isArray(s.plan.plays)) setPlanRaw({ ...initialPlan(), ...s.plan });
      if (typeof s?.offset === "number") setOffset(s.offset);
    } catch {}
    try {
      const l = JSON.parse(localStorage.getItem(LKEY) || "null") as LiveState | null;
      if (l && l.day && Array.isArray(l.plays)) setLiveRaw({ ...initialLive(l.day), ...l });
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(KEY, JSON.stringify({ plan, offset })); } catch {} }, [plan, offset, loaded]);
  useEffect(() => { if (loaded) try { localStorage.setItem(LKEY, JSON.stringify(live)); } catch {} }, [live, loaded]);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 1000); return () => clearInterval(t); }, []);

  void tick;
  const { now: realNow } = useConcierge();
  const clock = demo ? START_CLOCK + offset + (Date.now() - t0.current) / 60000 : jstMin(realNow) + new Date(realNow).getSeconds() / 60;
  const today = jstDate(realNow);
  // 日付が変わったら、実カレンダー用の計画はリセット
  useEffect(() => { if (loaded && !demo && live.day !== today) setLiveRaw(initialLive(today)); }, [loaded, demo, live.day, today]);
  const lctx: LCtx = useMemo(() => {
    const evts: LEvt[] = (data?.agenda ?? []).filter((a) => !a.event.allDay && Date.parse(a.event.end) > realNow).map((a) => ({
      id: a.event.id, title: a.event.title, start: jstMin(a.event.start), end: Math.max(jstMin(a.event.end), jstMin(a.event.start) + 5), location: a.event.location,
      leaveAt: a.route ? jstMin(a.route.departAt) : undefined,
    }));
    const first = data?.agenda.find((a) => a.route)?.route;
    const cands = (data?.spots ?? []).filter((s) => s.kind !== "parking").map((s) => ({ n: s.name, how: s.note, stay: STAY[s.kind] ?? 30, walk: 10 }));
    return { evts, now: Math.floor(clock), homeTravel: first ? Math.max(15, Math.round(first.totalMinutes)) : 30, cands };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, Math.floor(clock / 5)]);
  const homeBy = demo ? plan.homeBy : live.homeBy;
  const homeAt = demo ? sched(plan).home : layout(lctx, live).homeAt;
  const pinned = (id: string) => (demo ? !!plan.pins[id] : isPinned(live, id));
  const unbought = useMemo(() => (data?.shopping ?? []).filter((s) => !s.done).map((s) => s.name), [data?.shopping]);
  const list = acts(plan, unbought);
  const nextAct = demo ? list.find((x) => x.t > clock) : undefined;

  const go = useCallback((tab: string, keys: string[]) => {
    setHl((h) => ({ keys, nonce: h.nonce + 1, flash: true }));
    const to = TAB_PATH[tab] ?? "/";
    if (to !== path) router.push(to);
  }, [path, router]);

  // ハイライト: 画面が描画されたあとで、該当箇所を光らせてスクロール
  useEffect(() => {
    document.querySelectorAll(".hl,.flash").forEach((e) => e.classList.remove("hl", "flash"));
    if (!hl.keys.length) return;
    const id = setTimeout(() => {
      let first: Element | null = null;
      hl.keys.forEach((k) => document.querySelectorAll(`[data-hl="${k}"]`).forEach((el) => { el.classList.add("hl"); if (hl.flash) el.classList.add("flash"); first = first || el; }));
      if (hl.flash && first) (first as Element).scrollIntoView({ block: "center" });
    }, 60);
    return () => clearTimeout(id);
  }, [hl, path]);

  const commit = (r: ActResult, before: PlanState) => { if (r.changed) { setSnap({ plan: before, live }); setPlanRaw(r.state); } };
  const commitL = (r: LAct) => { if (r.changed) { setSnap({ plan, live }); setLiveRaw(r.state); } };
  const flashHl = (keys: string[] | undefined, f = true) => setHl({ keys: keys ?? [], nonce: hl.nonce + 1, flash: f });

  const addSpot = (p: Play) => {
    if (!demo) {
      const r = addPlayLive(lctx, live, { n: p.n, how: p.how, stay: p.stay, walk: walkOf(p.how) });
      commitL(r); setMsg({ where: "spot", ok: r.ok, text: r.lines.join(" "), n: p.n });
      if (r.ok) { setBanner(r.lines); flashHl(r.hl); }
      return r.ok;
    }
    const r = tryAddSpot(plan, p);
    commit(r, plan);
    setMsg({ where: "spot", ok: r.ok, text: r.lines.join(" "), n: p.n });
    if (r.ok) { setBanner(r.lines); setHl({ keys: r.hl ?? [], nonce: hl.nonce + 1, flash: true }); }
    return r.ok;
  };
  const dropSpot = (i: number) => {
    if (!demo) { const r = removePlayLive(lctx, live, i); commitL(r); setMsg(null); setBanner(r.lines); flashHl(r.hl); return; }
    const r = removeSpot(plan, i); commit(r, plan); setMsg(null);
    if (r.ok) { setBanner(r.lines); setHl({ keys: r.hl ?? [], nonce: hl.nonce + 1, flash: true }); }
  };
  const togglePin = (id: string) => {
    if (!demo) { const r = setPinLive(lctx, live, id, !isPinned(live, id)); commitL(r); setMsg({ where: "cal", ok: r.ok, text: r.lines.join(" ") }); return; }
    const r = setPin(plan, id, !plan.pins[id]); commit(r, plan); setMsg({ where: "cal", ok: r.ok, text: r.lines.join(" ") }); };
  const changeHomeBy = (d: number | "set" | "clear") => {
    let v: number | null;
    if (d === "clear") v = null; else if (d === "set") v = 18 * 60; else v = Math.max(6 * 60, Math.min(23 * 60 + 30, (homeBy ?? 18 * 60) + d));
    if (!demo) { const r = setHomeByLive(lctx, live, v); commitL(r); setMsg({ where: "hb", ok: r.ok, text: r.lines.join(" ") }); if (r.ok && r.changed) { setBanner(r.lines); flashHl(r.hl, false); } return; }
    const r = applyHomeBy(plan, v); commit(r, plan); setMsg({ where: "hb", ok: r.ok, text: r.lines.join(" ") });
    if (r.ok && r.changed) { setBanner(r.lines); setHl({ keys: r.hl ?? [], nonce: hl.nonce + 1, flash: false }); }
  };
  const pickLunch = (i: number) => setPlanRaw((p) => ({ ...p, sel: i }));
  const undo = () => { if (!snap) return; setPlanRaw(snap.plan); setLiveRaw(snap.live); setSnap(null); setChat(null); setMsg(null); setBanner(null); };
  const addChip = (p: Play) => {
    const r: { ok: boolean; lines: string[]; changed?: boolean; hl?: string[] } = demo ? tryAddSpot(plan, p) : addPlayLive(lctx, live, { n: p.n, how: p.how, stay: p.stay, walk: walkOf(p.how) });
    if (demo) commit(r as ActResult, plan); else commitL(r as LAct);
    setChat((c) => (c ? { ...c, lines: [...c.lines, ...r.lines.map((t) => ({ t, ok: r.ok }))], changed: c.changed || !!r.changed, hl: r.hl ?? c.hl, chips: c.chips.filter((x) => x.n !== p.n) } : c));
    if (r.ok) setBanner(r.lines);
  };

  const ask = async (text: string, aiOn = true) => {
    text = text.trim(); if (!text || busy) return;
    setBusy(true);
    let parsed: { understood: string; actions: Action[] } | null = null;
    if (aiOn) {
      try {
        const body = demo ? { text, plan } : { text, live: { summary: `帰宅の目安 ${hm(homeAt)} / 帰宅の希望 ${homeBy == null ? "なし" : hm(homeBy)} / 予定: ${lctx.evts.map((e) => `${e.title}(${e.id})${isPinned(live, e.id) ? "📌" : ""}`).join("、") || "なし"} / 遊び先: ${live.plays.map((p) => p.n).join("、") || "なし"}`, spots: lctx.cands.map((x) => x.n).slice(0, 30) } };
        const r = await fetch("/api/concierge/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (r.ok) { const j = (await r.json()) as { understood?: string; actions?: unknown } | null; if (j && typeof j.understood === "string") parsed = { understood: j.understood, actions: sanitizeActions(j.actions) }; }
      } catch {}
    }
    if (!parsed) parsed = parseLocal(text);
    const before = { plan, live }; let cur = plan, curL = live; const lines: Chat["lines"] = []; const chips: Play[] = []; let hlk: string[] = [], changed = false;
    for (const a of parsed.actions) {
      let r: { ok: boolean; lines: string[]; hl?: string[]; changed?: boolean };
      if (demo) { const x = doAction(cur, a); cur = x.state; r = x; if (x.chips) chips.push(...x.chips); }
      else { const x = doLive(lctx, curL, a as { type: string }); curL = x.state; r = x; if (x.chips) chips.push(...x.chips.map((c) => ({ n: c.n, how: c.how, stay: c.stay, st: "" }))); }
      changed = changed || !!r.changed; r.lines.forEach((t) => lines.push({ t, ok: r.ok })); if (r.hl) hlk = hlk.concat(r.hl);
    }
    if (changed) { setSnap(before); setPlanRaw(cur); setLiveRaw(curL); }
    setChat({ q: text, understood: parsed.understood, lines, chips, changed, hl: hlk });
    if (changed) setBanner(lines.filter((l) => l.ok).map((l) => l.t));
    setBusy(false);
  };

  const value: Ctx = {
    demo, plan, live, lctx, homeBy, homeAt, pinned, clock, shift: (m) => setOffset((o) => o + m), resetClock: () => { t0.current = Date.now(); setOffset(0); },
    nextAct, msg, banner, closeBanner: () => setBanner(null), chat, busy, ask, canUndo: !!snap, undo, addSpot, dropSpot, togglePin, addChip, changeHomeBy, pickLunch, go,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}

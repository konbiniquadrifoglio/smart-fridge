"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useConcierge } from "./ConciergeProvider";
import { acts, doAction, initialPlan, parseLocal, sanitizeActions, tryAddSpot, setPin, removeSpot, applyHomeBy, type Act, type Action, type ActResult, type Play, type PlanState } from "@/lib/planner";
import { START_CLOCK } from "@/lib/scenario";

export interface Chat { q: string; understood: string; lines: { t: string; ok: boolean }[]; chips: Play[]; changed: boolean; hl: string[] }
export interface Msg { where: "hb" | "cal" | "spot"; ok: boolean; text: string; n?: string }
interface Ctx {
  /** デモ（固定シナリオ）で動いているか。Google連携が有効なときは false */
  demo: boolean;
  plan: PlanState;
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
const TAB_PATH: Record<string, string> = { home: "/", navi: "/navi", calendar: "/calendar", mail: "/mail", spots: "/spots", shopping: "/shopping" };

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const { data } = useConcierge();
  const router = useRouter();
  const path = usePathname();
  const demo = !data || data.sources.calendar !== "live";
  const [plan, setPlanRaw] = useState<PlanState>(initialPlan);
  const [loaded, setLoaded] = useState(false);
  const [snap, setSnap] = useState<PlanState | null>(null);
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
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(KEY, JSON.stringify({ plan, offset })); } catch {} }, [plan, offset, loaded]);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 1000); return () => clearInterval(t); }, []);

  void tick;
  const clock = START_CLOCK + offset + (Date.now() - t0.current) / 60000;
  const unbought = useMemo(() => (data?.shopping ?? []).filter((s) => !s.done).map((s) => s.name), [data?.shopping]);
  const list = acts(plan, unbought);
  const nextAct = list.find((x) => x.t > clock);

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

  const commit = (r: ActResult, before: PlanState) => { if (r.changed) { setSnap(before); setPlanRaw(r.state); } };

  const addSpot = (p: Play) => {
    const r = tryAddSpot(plan, p);
    commit(r, plan);
    setMsg({ where: "spot", ok: r.ok, text: r.lines.join(" "), n: p.n });
    if (r.ok) { setBanner(r.lines); setHl({ keys: r.hl ?? [], nonce: hl.nonce + 1, flash: true }); }
    return r.ok;
  };
  const dropSpot = (i: number) => {
    const r = removeSpot(plan, i); commit(r, plan); setMsg(null);
    if (r.ok) { setBanner(r.lines); setHl({ keys: r.hl ?? [], nonce: hl.nonce + 1, flash: true }); }
  };
  const togglePin = (id: string) => { const r = setPin(plan, id, !plan.pins[id]); commit(r, plan); setMsg({ where: "cal", ok: r.ok, text: r.lines.join(" ") }); };
  const changeHomeBy = (d: number | "set" | "clear") => {
    let v: number | null;
    if (d === "clear") v = null; else if (d === "set") v = 18 * 60; else v = Math.max(11 * 60, Math.min(23 * 60 + 30, (plan.homeBy ?? 18 * 60) + d));
    const r = applyHomeBy(plan, v); commit(r, plan); setMsg({ where: "hb", ok: r.ok, text: r.lines.join(" ") });
    if (r.ok && r.changed) { setBanner(r.lines); setHl({ keys: r.hl ?? [], nonce: hl.nonce + 1, flash: false }); }
  };
  const pickLunch = (i: number) => setPlanRaw((p) => ({ ...p, sel: i }));
  const undo = () => { if (!snap) return; setPlanRaw(snap); setSnap(null); setChat(null); setMsg(null); setBanner(null); };
  const addChip = (p: Play) => {
    const r = tryAddSpot(plan, p); commit(r, plan);
    setChat((c) => (c ? { ...c, lines: [...c.lines, ...r.lines.map((t) => ({ t, ok: r.ok }))], changed: c.changed || !!r.changed, hl: r.hl ?? c.hl, chips: c.chips.filter((x) => x.n !== p.n) } : c));
    if (r.ok) setBanner(r.lines);
  };

  const ask = async (text: string, aiOn = true) => {
    text = text.trim(); if (!text || busy) return;
    setBusy(true);
    let parsed: { understood: string; actions: Action[] } | null = null;
    if (aiOn) {
      try {
        const r = await fetch("/api/concierge/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, plan }) });
        if (r.ok) { const j = (await r.json()) as { understood?: string; actions?: unknown } | null; if (j && typeof j.understood === "string") parsed = { understood: j.understood, actions: sanitizeActions(j.actions) }; }
      } catch {}
    }
    if (!parsed) parsed = parseLocal(text);
    const before = plan; let cur = plan; const lines: Chat["lines"] = []; const chips: Play[] = []; let hlk: string[] = [], changed = false;
    for (const a of parsed.actions) {
      const r = doAction(cur, a); cur = r.state; changed = changed || !!r.changed;
      r.lines.forEach((t) => lines.push({ t, ok: r.ok })); if (r.hl) hlk = hlk.concat(r.hl); if (r.chips) chips.push(...r.chips);
    }
    if (changed) { setSnap(before); setPlanRaw(cur); }
    setChat({ q: text, understood: parsed.understood, lines, chips, changed, hl: hlk });
    if (changed) setBanner(lines.filter((l) => l.ok).map((l) => l.t));
    setBusy(false);
  };

  const value: Ctx = {
    demo, plan, clock, shift: (m) => setOffset((o) => o + m), resetClock: () => { t0.current = Date.now(); setOffset(0); },
    nextAct, msg, banner, closeBanner: () => setBanner(null), chat, busy, ask, canUndo: !!snap, undo, addSpot, dropSpot, togglePin, addChip, changeHomeBy, pickLunch, go,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}

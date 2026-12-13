"use client";
import Link from "next/link";
import { useState } from "react";
import { usePlan } from "./PlanProvider";
import { useConcierge } from "./ConciergeProvider";
import { Card, Pin } from "./ui";
import { flow, hm, sched, type Flow } from "@/lib/planner";
import { layout } from "@/lib/livePlan";
import { hhmm } from "@/lib/time";
import { CAL_LUNCH, DEST_ST, HOME_ST, LUNCH } from "@/lib/scenario";

export const mapUrl = (n: string, st: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(st ? `${n} ${st}駅` : n)}`;

/** ① 次にやること（タップで該当タブへ移動してハイライト） */
export function NextCard() {
  const { demo, nextAct, plan, clock, go } = usePlan();
  const { data, now } = useConcierge();
  if (!demo) {
    if (!data) return null;
    const a = data.advice;
    const left = a.leaveAt ? Date.parse(a.leaveAt) - now : null;
    const mins = left == null ? null : Math.ceil(left / 60000);
    return (
      <Link href={a.eventId ? `/navi?e=${encodeURIComponent(a.eventId)}` : "/navi"} className="hero block">
        <small className="text-[12.5px] font-normal opacity-85">{left != null && left <= 180000 ? "まもなく！" : "次にやること"}</small>
        {a.leaveAt && left != null ? (
          <h2 className="mb-2 mt-1 text-[22px] leading-snug tracking-wide">{left > 0 ? `⏰ ${hhmm(a.leaveAt)}（あと${mins}分）に出発してください` : "🏃 出発時刻です！今すぐ出発してください"}</h2>
        ) : (
          <h2 className="mb-2 mt-1 text-[20px] leading-snug">{a.eventTitle ? `次の予定: ${a.eventTitle}` : "今日はこのあと予定なし"}</h2>
        )}
        <p className="text-[13px] font-normal leading-relaxed text-white/85">{a.body}</p>
        {a.chips.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{a.chips.map((c, i) => <span key={i} className="hero-chip">{c.text}</span>)}</div>}
      </Link>
    );
  }
  const S = sched(plan);
  if (!nextAct) return <section className="hero"><small className="text-[12.5px] font-normal opacity-85">今日のおでかけ</small><h2 className="mt-1 text-[22px] tracking-wide">おつかれさまでした 🎉</h2></section>;
  const left = Math.ceil(nextAct.t - clock), urgent = left <= 3;
  return (
    <button onClick={() => go(nextAct.tab, nextAct.hl)} className={`hero block w-full text-left ${urgent ? "hero-go" : ""}`}>
      <small className="text-[12.5px] font-normal opacity-85">{urgent ? "まもなく！" : "次にやること"}</small>
      <h2 className="mb-3 mt-1 text-[23px] leading-snug tracking-wide">{urgent ? "🏃" : "⏰"} {hm(nextAct.t)}（あと{left}分）に{nextAct.act}</h2>
      <div className="flex flex-wrap gap-2"><span className="hero-chip">🚆 10:00 {HOME_ST} 発</span><span className="hero-chip">🚆 {hm(S.ret)} {DEST_ST} 発</span></div>
      <p className="mt-2.5 text-[12px] font-normal opacity-90">タップして該当の場所を開く ›</p>
    </button>
  );
}

/** ② コンシェルジュに相談（帰りたい時刻・ランチ省略・固定の一括操作など） */
export function ChatCard() {
  const { chat, busy, ask, undo, canUndo, go } = usePlan();
  const [text, setText] = useState("");
  const ex = ["18時には帰りたい", "もっと遊びたい", "ランチを省略して", "固定を全部外して"];
  const { addChip } = usePlan();
  const send = (t: string) => { setText(""); void ask(t); };
  return (
    <Card title="💬 コンシェルジュに相談" right="自然な言葉でOK" className="mt-4">
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="例: 18時には帰りたい" enterKeyHint="send" className="field min-w-0 flex-1 px-3 py-2.5" />
        <button disabled={busy} className="btn-primary px-5">送信</button>
      </form>
      <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto">{ex.map((x) => <button key={x} onClick={() => send(x)} className="chip">{x}</button>)}</div>
      {busy && <p className="py-3 text-center text-[13px] font-normal text-stone-500"><span className="spin">⟳</span> 考えています…</p>}
      {chat && (
        <div className="mt-3 rounded-xl border border-gold/30 bg-white p-3 text-[13.5px]">
          <p className="text-[12px] font-normal text-stone-500">「{chat.q}」</p>
          <p className="mb-1.5 mt-0.5">{chat.understood}</p>
          <ul>{chat.lines.map((l, i) => <li key={i} className={l.ok ? "text-stone-800" : "text-red-700"}><span className={l.ok ? "text-leaf-500" : ""}>{l.ok ? "✓ " : "✕ "}</span>{l.t}</li>)}</ul>
          {chat.chips.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{chat.chips.map((x) => <button key={x.n} onClick={() => addChip(x)} className="btn-primary px-3 py-1.5 text-[13px]">＋ {x.n}</button>)}</div>}
          <div className="mt-2 flex flex-wrap gap-2">
            {chat.changed && chat.hl.length > 0 && <button onClick={() => go("navi", chat.hl)} className="btn-outline px-3.5 py-1.5 text-[13px]">ルートを見る</button>}
            {chat.changed && canUndo && <button onClick={undo} className="btn-sub px-3.5 py-1.5 text-[13px]">元に戻す</button>}
          </div>
        </div>
      )}
    </Card>
  );
}

/** ③ 帰宅の希望（時刻に合わせて自動で再編成） */
export function HomeByCard() {
  const { homeBy, homeAt, changeHomeBy, msg, demo } = usePlan();
  const m = msg?.where === "hb" ? msg : null;
  return (
    <Card hl="hb" title="🏠 帰宅の希望" right={homeBy == null ? "指定なし" : `${hm(homeBy)} までに`}>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => changeHomeBy(-30)} className="btn-sub px-3.5 py-1.5 text-[13px]">−30分</button>
        <button onClick={() => changeHomeBy(30)} className="btn-sub px-3.5 py-1.5 text-[13px]">＋30分</button>
        {homeBy == null ? <button onClick={() => changeHomeBy("set")} className="btn-outline px-3.5 py-1.5 text-[13px]">希望を設定</button> : <button onClick={() => changeHomeBy("clear")} className="btn-sub px-3.5 py-1.5 text-[13px]">解除</button>}
      </div>
      <p className="mt-2 text-[12px] font-normal text-stone-500">今の帰宅予定 {hm(homeAt)}{demo ? "" : " 頃（目安）"}{homeBy != null ? `（希望まで あと${homeBy - homeAt}分）` : ""} ・ 希望に合わせて{demo ? "ルート" : "予定"}を自動で再編成します</p>
      {m && <div className={m.ok ? "note-ok" : "note-ng"}>{m.text}</div>}
    </Card>
  );
}

/** ④ 今日の流れ（縦のタイムライン） */
export function Timeline() {
  const { plan, clock, nextAct, dropSpot, pickLunch } = usePlan();
  const [open, setOpen] = useState(false);
  const nodes = flow(plan);
  return (
    <ul>
      {nodes.map((x, i) => {
        const last = i === nodes.length - 1;
        if (x.ty === "link") return <li key={i} className="flex gap-3"><div className="flex w-3.5 shrink-0 justify-center"><div className="min-h-[30px] w-0.5 bg-gold-light" /></div><div className="py-1.5 text-[13px] text-gold-dark">↓ {x.txt}</div></li>;
        const n = x as Flow;
        const past = n.t <= clock && n.t !== nextAct?.t, cur = n.t === nextAct?.t;
        const dot = n.ty === "home" ? "border-stone-400" : n.ty === "spot" ? "border-gold bg-[#f5ead0]" : n.ty === "play" ? "border-leaf-500 bg-leaf-100" : n.ty === "fixed" ? "border-gold bg-gold" : "border-leaf-600";
        return (
          <li key={i} data-hl={n.k} className={`-mx-1.5 flex gap-3 rounded-xl px-1.5 ${past ? "opacity-40" : ""}`}>
            <div className="flex w-3.5 shrink-0 flex-col items-center"><div className={`mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full border-[3px] bg-white ${dot} ${cur ? "!bg-leaf-500 shadow-[0_0_0_5px_rgba(31,107,85,.25)]" : ""}`} />{!last && <div className="my-0.5 min-h-[10px] w-0.5 flex-1 bg-gold-light" />}</div>
            <div className="min-w-0 flex-1 pb-1.5">
              {n.ty === "spot" ? (() => { const l = LUNCH[plan.sel]; return (
                <>
                  <div className="flex items-baseline justify-between gap-2"><b className="text-[16px] font-semibold">{l.n}</b><span className="tnum whitespace-nowrap text-[19px] font-semibold">{hm(n.t)}<small className="ml-0.5 text-[12px] font-normal text-stone-500">着</small></span></div>
                  <span className="tag-leaf">📅 {CAL_LUNCH}</span><span className="tag">〜{hm(n.end!)}{n.end! < 720 ? "（短縮）" : ""}</span> <Pin on={!!plan.pins.lunch} /> <span className="tag">{l.d}</span>
                  <div className="mt-2 flex flex-wrap gap-2"><a href={l.u} target="_blank" rel="noopener noreferrer" className="btn-outline px-3.5 py-1.5 text-[13px]">🔗 {l.ok ? "席を予約する" : "地図で見る"}</a><button onClick={() => setOpen(!open)} className="btn-sub px-3.5 py-1.5 text-[13px]">{open ? "閉じる" : "お店を変える"}</button></div>
                  {open && <div className="mt-2.5 flex flex-col gap-2">{LUNCH.map((o, j) => <button key={j} onClick={() => pickLunch(j)} className={`w-full rounded-xl border-[1.5px] bg-white p-2.5 text-left ${j === plan.sel ? "border-leaf-600 bg-leaf-50" : "border-gold/35"}`}><b className="flex justify-between text-[14.5px]">{o.n}<span>{j === plan.sel ? "✓" : ""}</span></b><p className="text-[12px] font-normal text-stone-500">{o.d}</p></button>)}</div>}
                </>); })()
              : n.ty === "play" ? (
                <>
                  <div className="flex items-baseline justify-between gap-2"><b className="text-[16px] font-semibold">{n.main}<i className="ml-1.5 text-[13px] font-normal not-italic text-stone-500">遊ぶ</i></b><span className="tnum whitespace-nowrap text-[19px] font-semibold">{hm(n.t)}<small className="ml-0.5 text-[12px] font-normal text-stone-500">着</small></span></div>
                  <span className="tag">{n.tag}</span><span className="tag">滞在の目安 {n.stay}分</span>
                  <div className="mt-2 flex flex-wrap gap-2"><a href={mapUrl(n.main, n.st!)} target="_blank" rel="noopener noreferrer" className="btn-outline px-3.5 py-1.5 text-[13px]">🗺 地図で見る</a><button onClick={() => dropSpot(n.i!)} className="btn-sub px-3.5 py-1.5 text-[13px]">予定から外す</button></div>
                </>)
              : n.ty === "fixed" ? (
                <><div className="flex items-baseline justify-between gap-2"><b className="text-[16px] font-semibold">{n.main}</b><span className="tnum text-[19px] font-semibold">{hm(n.t)}</span></div><span className="tag">{n.tag}</span> <Pin on={!!n.pinned} /></>)
              : (
                <><div className="flex items-baseline justify-between gap-2"><b className="text-[16px] font-semibold">{n.main}{n.pf && <i className="ml-1.5 text-[13px] font-normal not-italic text-stone-500">{n.pf}</i>}</b><span className="tnum whitespace-nowrap text-[19px] font-semibold">{hm(n.t)}<small className="ml-0.5 text-[12px] font-normal text-stone-500">{n.verb}</small></span></div>{n.tag && <span className="tag">{n.tag}</span>}</>)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Googleカレンダー連携中の「今日の流れ」: 実際の予定と、予定の隙間に入れた遊び先 */
export function LiveTimeline() {
  const { lctx, live, clock, togglePin, dropSpot, pinned } = usePlan();
  const L = layout(lctx, live);
  if (!L.items.length) return <p className="py-3 text-center text-[13px] font-normal text-stone-500">今日はこのあと予定がありません。スポットから遊び先を追加できます。</p>;
  const nextT = L.items.find((x) => x.t > clock)?.t;
  return (
    <>
      <ul>
        {L.items.map((x, i) => {
          const past = x.t <= clock && x.t !== nextT, cur = x.t === nextT;
          const dot = x.ty === "ev" ? "border-gold bg-gold" : x.ty === "play" ? "border-leaf-500 bg-leaf-100" : "border-leaf-600";
          return (
            <li key={x.k} data-hl={x.k} className={`-mx-1.5 flex gap-3 rounded-xl px-1.5 ${past ? "opacity-40" : ""}`}>
              <div className="flex w-3.5 shrink-0 flex-col items-center"><div className={`mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full border-[3px] bg-white ${dot} ${cur ? "!bg-leaf-500 shadow-[0_0_0_5px_rgba(31,107,85,.25)]" : ""}`} /><div className="my-0.5 min-h-[14px] w-0.5 flex-1 bg-gold-light" /></div>
              <div className="min-w-0 flex-1 pb-2.5">
                {x.ty === "leave" ? (
                  <div className="flex items-baseline justify-between gap-2"><b className="text-[15px] font-semibold">🚶 出発（{x.ev.title}へ）</b><span className="tnum text-[19px] font-semibold">{hm(x.t)}<small className="ml-0.5 text-[12px] font-normal text-stone-500">発</small></span></div>
                ) : x.ty === "play" ? (
                  <>
                    <div className="flex items-baseline justify-between gap-2"><b className="text-[16px] font-semibold">{x.p.n}<i className="ml-1.5 text-[13px] font-normal not-italic text-stone-500">遊ぶ</i></b><span className="tnum whitespace-nowrap text-[19px] font-semibold">{hm(x.t)}<small className="ml-0.5 text-[12px] font-normal text-stone-500">着</small></span></div>
                    <span className="tag">滞在の目安 {x.p.stay}分（〜{hm(x.end)}）</span>
                    <div className="mt-2 flex flex-wrap gap-2"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.p.n)}`} target="_blank" rel="noopener noreferrer" className="btn-outline px-3.5 py-1.5 text-[13px]">🗺 地図で見る</a><button onClick={() => dropSpot(x.i)} className="btn-sub px-3.5 py-1.5 text-[13px]">予定から外す</button></div>
                  </>
                ) : (
                  <>
                    <div className="flex items-baseline justify-between gap-2"><b className={`text-[16px] font-semibold ${x.skipped ? "line-through" : ""}`}>{x.ev.title}</b><span className="tnum whitespace-nowrap text-[19px] font-semibold">{hm(x.t)}</span></div>
                    {x.ev.location && <span className="tag">{x.ev.location}</span>}
                    <span className="tag">〜{hm(x.end)}{x.trimmed > 0 ? `（${x.trimmed}分早く切り上げる想定）` : ""}</span>
                    {x.skipped && <span className="tag">見送りの想定</span>}
                    <div className="mt-1"><Pin on={pinned(x.ev.id)} long onClick={() => togglePin(x.ev.id)} /></div>
                  </>
                )}
              </div>
            </li>
          );
        })}
        <li data-hl="home2" className="-mx-1.5 flex gap-3 rounded-xl px-1.5"><div className="flex w-3.5 shrink-0 flex-col items-center"><div className="mt-1.5 h-3.5 w-3.5 rounded-full border-[3px] border-stone-400 bg-white" /></div><div className="flex flex-1 items-baseline justify-between gap-2 pb-1"><b className="text-[16px] font-semibold">自宅<i className="ml-1.5 text-[13px] font-normal not-italic text-stone-500">帰宅（目安）</i></b><span className="tnum text-[19px] font-semibold">{hm(L.homeAt)}<small className="ml-0.5 text-[12px] font-normal text-stone-500">着</small></span></div></li>
      </ul>
      <p className="mt-2 text-[12px] font-normal text-stone-500">予定どうしの移動時間は含まれません。帰宅は「最後の予定の終了＋家までの所要（目安）」で計算しています。</p>
    </>
  );
}

"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ChevronRight, Footprints, MapPin, Train } from "lucide-react";
import { useConcierge } from "./ConciergeProvider";
import { usePlan } from "./PlanProvider";
import { Card, Pin, SpotLink } from "./ui";
import { ChatCard, HomeByCard, LiveTimeline, mapUrl, NextCard, Timeline } from "./plan-ui";
import { layout } from "@/lib/livePlan";
import { ExitMap, StationMap } from "./Maps";
import { hm, sched } from "@/lib/planner";
import { CATS, DEMO_MAILS, SPOTS, type Spot0 } from "@/lib/scenario";
import { hhmm } from "@/lib/time";
import type { RouteStep, Spot } from "@/lib/types";

const Loading = () => <p className="py-24 text-center text-[13px] font-normal text-stone-500">コンシェルジュが状況を確認中…</p>;

// ───────── ホーム
const ROWS = [["navi", "🚆", "おでかけ"], ["calendar", "📅", "予定"], ["mail", "✉️", "メール"], ["spots", "📍", "スポット"], ["shopping", "🛒", "買い物"]] as const;
const HREF: Record<string, string> = { navi: "/navi", calendar: "/calendar", mail: "/mail", spots: "/spots", shopping: "/shopping" };

export function HomeTab() {
  const { data, error, loading, now } = useConcierge();
  const { demo, plan, live, lctx, pinned: isPin, homeAt, homeBy } = usePlan();
  const [open, setOpen] = useState<Set<string>>(new Set());
  if (!data) return error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : <Loading />;
  const un = data.shopping.filter((s) => !s.done);
  const S = sched(plan);
  const pinned = Object.values(plan.pins).filter(Boolean).length;
  const brief: Record<string, string> = demo
    ? {
        navi: `光が丘 10:00発 ／ 大門 ${hm(S.ret)}発 ／ 帰宅 ${hm(S.home)}${plan.homeBy != null ? `（希望 ${hm(plan.homeBy)}）` : ""}`,
        calendar: `今日${3 + plan.plays.length}件 ・ 📌固定 ${pinned}件`,
        mail: `予定に関連 ${DEMO_MAILS.filter((m) => m.rel).length}件（田中さんほか）`,
        spots: plan.plays.length ? `遊び先 ${plan.plays.length}件: ${plan.plays.map((p) => p.n).join("・")}` : "駅の周辺・観光地を検索",
        shopping: un.length ? `未購入 ${un.length}件: ${un.map((s) => s.name).join("・")}` : "すべて購入済み 🎉",
      }
    : {
        navi: `${data.advice.leaveAt ? `${hhmm(data.advice.leaveAt)} に出発 ／ ` : data.advice.eventTitle ? `次の予定: ${data.advice.eventTitle} ／ ` : ""}帰宅の目安 ${hm(homeAt)}${homeBy != null ? `（希望 ${hm(homeBy)}）` : ""}`,
        calendar: `今日${data.agenda.length}件 ・ 📌固定 ${lctx.evts.filter((e) => isPin(e.id)).length}件`,
        mail: `予定に関連 ${data.agenda.filter((a) => a.mailNotes.length).length}件`,
        spots: live.plays.length ? `遊び先 ${live.plays.length}件: ${live.plays.map((p) => p.n).join("・")}` : data.spots.length ? `おすすめ ${data.spots.length}件（${data.spots[0].name}ほか）` : "おすすめスポットなし",
        shopping: un.length ? `未購入 ${un.length}件: ${un.map((s) => s.name).join("・")}` : "すべて購入済み 🎉",
      };
  const detail: Record<string, string[]> = demo
    ? {
        navi: [`10:00 ${"光が丘"} 発`, `${hm(S.ret)} 大門 発`, `${hm(S.home)} 自宅 着`],
        calendar: ["11:00 ランチ（大門）", "15:00 オンライン打合せ（自宅）", "19:00 家族で夕食（光が丘）", ...plan.plays.map((p) => `追加: ${p.n}`)],
        mail: DEMO_MAILS.filter((m) => m.rel).map((m) => `${m.from}: ${m.subject}`),
        spots: plan.plays.length ? plan.plays.map((p, i) => `${i + 1}. ${p.n}（${p.st}駅・滞在${p.stay}分）`) : ["遊び先: 未設定", "大門駅・光が丘駅の周辺スポットを検索できます"],
        shopping: data.shopping.map((s) => `${s.done ? "✅" : "⬜"} ${s.name}（${s.quantity}${s.unit}）`),
      }
    : {
        navi: data.agenda.filter((a) => a.route).map((a) => `${hhmm(a.route!.departAt)} 出発 → ${hhmm(a.event.start)} ${a.event.title}`),
        calendar: data.agenda.map((a) => `${a.event.allDay ? "終日" : hhmm(a.event.start)} ${a.event.title}`),
        mail: data.agenda.flatMap((a) => a.mailNotes),
        spots: live.plays.length ? live.plays.map((p, i) => `${i + 1}. ${p.n}（滞在${p.stay}分）`) : data.spots.map((s) => s.name),
        shopping: data.shopping.map((s) => `${s.done ? "✅" : "⬜"} ${s.name}`),
      };
  void now; void loading;
  const all = open.size === ROWS.length;
  const toggle = (k: string) => setOpen((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; });
  return (
    <>
      <NextCard />
      <ChatCard />
      <div className="mt-3 flex justify-end"><button onClick={() => setOpen(all ? new Set() : new Set(ROWS.map((r) => r[0])))} className="border-b border-dashed border-gold text-[12px] text-leaf-500">{all ? "すべて閉じる" : "すべて開く"}</button></div>
      <div className="surface mt-1.5 overflow-hidden">
        {ROWS.map(([k, ic, t]) => {
          const o = open.has(k);
          return (
            <div key={k} className="border-b border-gold/20 last:border-0">
              <button onClick={() => toggle(k)} className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold-light bg-leaf-50 text-[18px]">{ic}</span>
                <span className="min-w-0 flex-1"><b className="block text-[13px] tracking-wide text-leaf-500">{t}</b><span className={`block text-[14.5px] ${o ? "" : "truncate"}`}>{brief[k]}</span></span>
                <ChevronRight size={18} className={`shrink-0 text-gold transition-transform ${o ? "rotate-90" : ""}`} />
              </button>
              {o && (
                <ul className="px-3.5 pb-3 pl-[62px] text-[13px] text-stone-700">
                  {detail[k].map((l, i) => <li key={i} className="py-0.5">{l}</li>)}
                  <li><Link href={HREF[k]} className="mt-2 inline-block rounded-full border-[1.5px] border-leaf-600/40 bg-white px-3.5 py-1 text-[13px] text-leaf-600">{t}を開く ›</Link></li>
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

// ───────── おでかけ
export function NaviTab() {
  const { demo, banner, closeBanner } = usePlan();
  const { data } = useConcierge();
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      {banner && (
        <div className="flex items-start gap-2.5 rounded-xl border border-leaf-100 bg-leaf-50 p-3 text-[13px] text-leaf-600">
          <span>🔄</span><div className="min-w-0 flex-1">{banner.map((l, i) => <div key={i} className={i === 0 ? "font-semibold" : ""}>{l}</div>)}</div>
          <button onClick={closeBanner} aria-label="閉じる" className="text-leaf-500">✕</button>
        </div>
      )}
      <NextCard />
      <HomeByCard />
      {demo ? <Card title="今日の流れ" right="お店はタップで変更"><Timeline /></Card> : (
        <>
          <Card title="今日の流れ" right="Googleカレンダー"><LiveTimeline /></Card>
          <Suspense fallback={null}><LiveNavi /></Suspense>
        </>
      )}
    </div>
  );
}

function stepLine(s: RouteStep) {
  if (s.kind === "walk") return `${s.to ?? "目的地"}へ徒歩${s.minutes}分（${hhmm(s.startAt)}発）`;
  return `${hhmm(s.startAt)}発 ${s.line ?? ""}${s.to ? `（${s.to}着 ${hhmm(s.endAt)}）` : ""}`;
}
/** Googleカレンダー連携中: 実際の予定ごとの経路・出口案内 */
function LiveNavi() {
  const { data, now } = useConcierge();
  const q = useSearchParams().get("e");
  const [pick, setPick] = useState<{ id: string; i: number }>({ id: "", i: 0 });
  if (!data) return null;
  const item = data.agenda.find((a) => a.event.id === (q ?? data.focusEventId) && a.route) ?? data.agenda.find((a) => a.route);
  if (!item?.route) return <p className="py-10 text-center text-[13px] font-normal text-stone-500">経路を計算できる予定がありません。<br />場所つきの予定をGoogleカレンダーに登録すると、出発リミットを案内します。</p>;
  const { route: r, event: e } = item;
  const options = item.exits?.length ? item.exits : item.exit ? [item.exit] : [];
  const idx = pick.id === e.id ? Math.min(pick.i, options.length - 1) : 0;
  const exit = options[idx];
  const left = Date.parse(r.departAt) - now, over = left <= 0, urgent = !over && left < 180000;
  const t = Math.max(0, Math.floor(left / 1000));
  return (
    <div className="space-y-4">
      <section className={`rounded-xl border-2 p-4 ${over ? "border-red-300 bg-red-50" : urgent ? "border-orange-300 bg-orange-50" : "border-gold/50 bg-[#fbf6e9]"}`}>
        <h2 className="flex items-center gap-1.5 text-[14px]"><AlertTriangle size={16} className="text-gold" />出発リミットカウントダウン</h2>
        {over ? <p className="my-3 text-center text-[22px] text-red-600">出発時刻を過ぎました</p> : (
          <p className="my-3 text-center text-[17px]">出発まで あと <span className={`tnum text-[38px] ${urgent ? "text-red-600" : "text-leaf-600"}`}>{Math.floor(t / 60)}</span>分 <span className={`tnum text-[38px] ${urgent ? "text-red-600" : "text-leaf-600"}`}>{String(t % 60).padStart(2, "0")}</span>秒</p>
        )}
        <p className="text-center text-[14px]">{hhmm(r.departAt)} までにここを出れば {hhmm(e.start)} に間に合います！</p>
        <ol className="mt-3 space-y-1.5 border-t border-gold/30 pt-3 text-[12.5px] text-stone-700">
          {r.steps.map((s, i) => <li key={i} className="flex items-start gap-2">{s.kind === "walk" ? <Footprints size={15} className="mt-0.5 shrink-0 text-leaf-500" /> : <Train size={15} className="mt-0.5 shrink-0 text-rose-500" />}<span>{stepLine(s)}</span></li>)}
          <li className="flex items-center gap-2"><MapPin size={15} className="shrink-0 text-leaf-500" />{hhmm(r.arriveAt)} 到着</li>
        </ol>
      </section>
      {exit ? (
        <Card title="駅口＆出口案内" right={exit.aiEstimated ? "AI推定・現地表示を優先" : undefined}>
          {options.length > 1 && <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto" role="tablist">{options.map((o, i) => <button key={i} role="tab" aria-selected={i === idx} onClick={() => setPick({ id: e.id, i })} className={i === idx ? "chip-on" : "chip"}>{o.station.replace(/駅$/, "")}・{o.exit}{i === 0 ? " ★" : ""}</button>)}</div>}
          {exit.note && <p className="mb-2 text-[12px] text-gold-dark">💡 {exit.note}</p>}
          <StationMap name={exit.station} />
          <h3 className="mb-2 mt-3 text-[14.5px]">{exit.station}（{exit.line}）→【{exit.exit}】{r.destLabel}{(exit.walkMinutes ?? 0) <= 2 ? "直結" : `まで徒歩${exit.walkMinutes}分`}</h3>
          <div className="flex gap-3"><ol className="flex-1 list-decimal space-y-2 pl-5 text-[13px] font-normal leading-relaxed text-stone-700">{(exit.walkSteps.length ? exit.walkSteps : [`${exit.line}${exit.station}で降車`, `【${exit.exit}】へ進む`]).map((s, i) => <li key={i}>{s}</li>)}</ol><div className="w-[120px] shrink-0"><ExitMap exit={exit.exit} dest={r.destLabel.slice(0, 6)} /></div></div>
          {exit.carHint && <p className="mt-3 rounded-lg bg-leaf-50 px-3 py-2 text-[12.5px] text-leaf-600">🚃 おすすめ乗車位置: {exit.carHint}</p>}
        </Card>
      ) : <Card title="駅口＆出口案内"><p className="text-[13px] font-normal text-stone-500">出口情報は取得できませんでした（Gemini未接続、または推定の確度が低い場合は表示しません）。</p></Card>}
    </div>
  );
}

// ───────── 予定
export function CalendarTab() {
  const { demo, plan, togglePin, msg, live, lctx, pinned } = usePlan();
  const { data } = useConcierge();
  if (!data) return <Loading />;
  if (!demo) {
    const L = layout(lctx, live);
    const mm = msg?.where === "cal" ? msg : null;
    const plays = L.items.filter((x) => x.ty === "play");
    return (
      <>
        <Card title="今日の予定" right="Googleカレンダー">
          {data.agenda.length === 0 && <p className="text-[13px] font-normal text-stone-500">今日の予定はありません。</p>}
          {data.agenda.map((a) => {
            const timed = !a.event.allDay && lctx.evts.some((e) => e.id === a.event.id);
            return (
              <div key={a.event.id} data-hl={"ev-" + a.event.id} className="flex gap-3 border-b border-gold/20 py-3 last:border-0">
                <div className="tnum w-14 shrink-0 text-[15px]">{a.event.allDay ? "終日" : hhmm(a.event.start)}{!a.event.allDay && <small className="block text-[11px] font-normal text-stone-500">〜{hhmm(a.event.end)}</small>}</div>
                <div className="min-w-0"><b className="text-[15px]">{a.event.title}</b>{a.event.location && <p className="text-[12.5px] font-normal text-stone-500">場所: {a.event.location}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-2">{timed && <Pin on={pinned(a.event.id)} long onClick={() => togglePin(a.event.id)} />}{a.route && <Link href={`/navi?e=${encodeURIComponent(a.event.id)}`} className="rounded-md bg-leaf-100 px-2 text-[11px] text-leaf-600">乗車プランを見る ›</Link>}</div></div>
              </div>
            );
          })}
          {plays.map((x) => x.ty === "play" && (
            <div key={x.k} className="flex gap-3 border-t border-gold/20 py-3"><div className="tnum w-14 shrink-0 text-[15px]">{hm(x.t)}<small className="block text-[11px] font-normal text-stone-500">追加</small></div><div><b className="text-[15px]">{x.p.n}で遊ぶ</b><p className="text-[12.5px] font-normal text-stone-500">滞在{x.p.stay}分（スポットから追加）</p></div></div>
          ))}
          {mm && <div className={mm.ok ? "note-ok" : "note-ng"}>{mm.text}</div>}
        </Card>
        <p className="mt-2 text-[12px] font-normal text-stone-500">📌 固定した予定は動かさず、その隙間に遊び先を入れます。固定なしの予定は、時間が足りないときに早めの切り上げ・見送りの想定で調整します（カレンダー自体は変更しません）。</p>
      </>
    );
  }
  const S = sched(plan);
  const m = msg?.where === "cal" ? msg : null;
  const pb = (id: string) => <Pin on={!!plan.pins[id]} long onClick={() => togglePin(id)} />;
  return (
    <>
      <Card title="今日の予定" right="Googleカレンダー">
        <div data-hl="ev-lunch" className="-mx-2 flex gap-3 rounded-xl bg-leaf-50 px-2 py-3">
          <div className="tnum w-[52px] shrink-0 text-[15px]">11:00<small className="block text-[11px] font-normal text-stone-500">〜12:00</small></div>
          <div><b className="text-[15px]">ランチ（大門）{plan.lunchSkip && <span className="ml-1 rounded-md bg-amber-100 px-2 text-[11px] text-amber-800">省略中</span>}</b><p className="text-[12.5px] font-normal text-stone-500">場所: 港区 大門駅周辺{plan.lunchEnd < 720 && !plan.lunchSkip ? ` ・ 〜${hm(plan.lunchEnd)}に短縮` : ""}</p><div className="mt-1 flex flex-wrap items-center gap-2">{pb("lunch")}<Link href="/navi" className="rounded-md bg-leaf-100 px-2 text-[11px] text-leaf-600">乗車プランを見る ›</Link></div></div>
        </div>
        {S.dai.concat(S.hik).map((x) => (
          <div key={x.n} className="flex gap-3 border-b border-gold/20 py-3"><div className="tnum w-[52px] shrink-0 text-[15px]">{hm(x.ps)}<small className="block text-[11px] font-normal text-stone-500">追加</small></div><div><b className="text-[15px]">{x.n}で遊ぶ</b><p className="text-[12.5px] font-normal text-stone-500">{x.st}駅 ・ 滞在{x.stay}分（スポットから追加）</p></div></div>
        ))}
        <div data-hl="ev-meeting" className="flex gap-3 border-b border-gold/20 py-3"><div className="tnum w-[52px] shrink-0 text-[15px]">15:00<small className="block text-[11px] font-normal text-stone-500">〜16:00</small></div><div><b className="text-[15px]">オンライン打合せ</b><p className="text-[12.5px] font-normal text-stone-500">場所: 自宅（Meet）</p><div className="mt-1">{pb("meeting")}</div></div></div>
        <div data-hl="ev-dinner" className="flex gap-3 py-3"><div className="tnum w-[52px] shrink-0 text-[15px]">19:00<small className="block text-[11px] font-normal text-stone-500">〜21:00</small></div><div><b className="text-[15px]">家族で夕食</b><p className="text-[12.5px] font-normal text-stone-500">場所: 練馬区 光が丘</p><div className="mt-1">{pb("dinner")}</div></div></div>
        {m && <div className={m.ok ? "note-ok" : "note-ng"}>{m.text}</div>}
      </Card>
      <p className="mt-2 text-[12px] font-normal text-stone-500">📌 固定した予定には必ず間に合うようにルートを組みます。固定なしの予定は、時間が足りないときに短縮・省略して調整します。</p>
    </>
  );
}

// ───────── メール
export function MailTab() {
  const { demo } = usePlan();
  const { data } = useConcierge();
  if (!data) return <Loading />;
  const live = data.agenda.filter((a) => a.mailNotes.length || a.related);
  return (
    <>
      <Card title="最近のメール" right="Gmail ・ 直近48時間">
        {demo ? DEMO_MAILS.map((m, i) => (
          <div key={i} className={`border-b border-gold/20 py-3 last:border-0 ${m.rel ? "" : "opacity-55"}`}>
            <div className="flex justify-between text-[12px] font-normal text-stone-500"><span>{m.from}</span><span>{m.when}</span></div>
            <b className="my-0.5 block text-[14.5px]">{m.subject}</b><p className="text-[12.5px] font-normal text-stone-500">{m.body}</p>
            {m.note && <div className="mt-1.5 rounded-lg border border-leaf-100 bg-leaf-50 px-2.5 py-1.5 text-[12.5px] text-leaf-600">✨ {m.note}</div>}
          </div>
        )) : (
          <>
            {live.length === 0 && <p className="text-[13px] font-normal text-stone-500">予定に関連するメールはありません。</p>}
            {live.map((a) => (
              <div key={a.event.id} className="border-b border-gold/20 py-3 last:border-0">
                <b className="text-[14.5px]">{a.event.title}</b>
                {a.related && <p className="mt-1 text-[12.5px] font-normal text-stone-500">{a.related.from}: 「{a.related.quote}」</p>}
                {a.mailNotes.map((n, i) => <div key={i} className="mt-1.5 rounded-lg border border-leaf-100 bg-leaf-50 px-2.5 py-1.5 text-[12.5px] text-leaf-600">✨ {n}</div>)}
              </div>
            ))}
          </>
        )}
      </Card>
      <p className="mt-2 text-[12px] font-normal text-stone-500">予定に関係しそうなメールを選び、待ち合わせ時刻や入館方法などの要点を拾います。</p>
    </>
  );
}

// ───────── 買い物
export function ShoppingTab() {
  const { data, toggleItem } = useConcierge();
  if (!data) return <Loading />;
  return (
    <>
      <Card hl="shop" title="帰りに買うもの" right="冷蔵庫リスト">
        {data.shopping.length === 0 && <p className="text-[13px] font-normal text-stone-500">未購入のものはありません 🎉</p>}
        {data.shopping.map((s) => (
          <button key={s.id} onClick={() => toggleItem(s.id)} className="flex w-full items-center gap-3 py-2 text-left">
            <span className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md border-2 text-sm text-white ${s.done ? "border-leaf-600 bg-leaf-600" : "border-gold"}`}>{s.done ? "✓" : ""}</span>
            <span className={`text-[15px] ${s.done ? "text-stone-400 line-through" : ""}`}>{s.name}{s.quantity > 0 && <span className="ml-1 font-normal text-stone-500">({s.quantity}{s.unit})</span>}{s.note && <span className="font-normal text-stone-400"> - {s.note}</span>}</span>
          </button>
        ))}
        <p className="mt-2 text-[12px] font-normal text-stone-500">{data.shoppingHint ?? "※ 光が丘駅前の店で買えます（帰り道）。"}チェックすると冷蔵庫アプリのリストにも反映されます。</p>
      </Card>
    </>
  );
}

// ───────── スポット
interface Cand { n: string; how: string; stay: number; d: string; c?: string }
function SpotItem({ x, st, ai, sample }: { x: Cand; st: string; ai?: boolean; sample?: boolean }) {
  const { demo, plan, live, addSpot, dropSpot, msg } = usePlan();
  const idx = (demo ? plan.plays : live.plays).findIndex((p) => p.n === x.n);
  const m = msg?.where === "spot" && msg.n === x.n && !msg.ok ? msg : null;
  return (
    <div className="mt-2.5 rounded-xl border border-gold/30 bg-white p-3">
      <b className="text-[15px]">{x.n}</b> {ai && <span className="rounded-md bg-[#f5ead0] px-2 text-[11px] text-gold-dark">AI提案</span>}{sample && <span className="rounded-md bg-amber-100 px-2 text-[11px] text-amber-800">サンプル</span>}
      <div className="text-[12.5px] text-leaf-500">🚶 {x.how}{x.stay ? ` ・ 滞在の目安 ${x.stay}分` : ""}</div>
      <p className="text-[12.5px] font-normal text-stone-500">{x.d}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <a href={mapUrl(x.n, st)} target="_blank" rel="noopener noreferrer" className="btn-outline px-3.5 py-1.5 text-[13px]">🗺 地図で見る</a>
        {idx >= 0 ? <button onClick={() => dropSpot(idx)} className="btn-sub px-3.5 py-1.5 text-[13px]">✓ 追加済み（外す）</button> : <button onClick={() => addSpot({ n: x.n, how: x.how, stay: x.stay || 60, st })} className="btn-primary px-3.5 py-1.5 text-[13px]">今日の予定に追加</button>}
      </div>
      {m && <div className="note-ng"><b className="block">追加できません</b>{m.text}</div>}
    </div>
  );
}

export function SpotsTab() {
  const { demo } = usePlan();
  const { data } = useConcierge();
  const [stn, setStn] = useState("大門");
  const [cat, setCat] = useState<string>("すべて");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ q: string; items: Cand[] } | null>(null);
  const [err, setErr] = useState("");
  const [aiOk, setAiOk] = useState(true);
  if (!data) return <Loading />;
  const search = async (text: string) => {
    text = text.trim(); if (!text || busy) return;
    setBusy(true); setErr(""); setRes(null);
    try {
      const r = await fetch("/api/spots/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(demo ? { station: stn, q: text } : { place: data.area, q: text }) });
      const j = (await r.json()) as { available: boolean; items: Cand[] };
      if (!j.available) { setAiOk(false); setErr("AI検索は、サーバーに GEMINI_API_KEY を設定すると使えます。"); }
      else if (!j.items.length) setErr("見つかりませんでした。言い方を変えてみてください。");
      else setRes({ q: text, items: j.items });
    } catch { setErr("検索に失敗しました。通信を確認してください。"); }
    setBusy(false);
  };
  const place = demo ? stn : data.area;
  const searchCard = (
    <Card title="観光地・スポットを探す" right={aiOk ? "AIが提案" : ""}>
      <form onSubmit={(e) => { e.preventDefault(); void search(q); }} className="flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`例: ${demo ? stn : "この近く"}で遊べる観光地を検索して`} enterKeyHint="search" className="field min-w-0 flex-1 px-3 py-2.5" /><button disabled={busy} className="btn-primary px-5">検索</button></form>
      <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto">{[["観光地を検索して", "観光地を検索して"], ["雨でも楽しめる場所", "雨でも楽しめる"], ["1時間で回れる散歩スポット", "1時間で散歩"], ["子どもと遊べる場所", "子連れ向け"]].map(([v, l]) => <button key={v} onClick={() => { setQ(v); void search(v); }} className="chip">{l}</button>)}</div>
      {busy && <p className="py-3 text-center text-[13px] font-normal text-stone-500"><span className="spin">⟳</span> 「{place}」周辺を調べています…</p>}
      {err && <p className="py-3 text-center text-[13px] font-normal text-stone-500">{err}</p>}
      {res && <><p className="mt-3.5 text-[13px]">検索結果（{res.q}）<button onClick={() => setRes(null)} className="btn-sub ml-1.5 px-2.5 py-0.5 text-[12px]">閉じる</button></p>{res.items.map((x) => <SpotItem key={x.n} x={x} st={demo ? stn : ""} ai />)}<p className="mt-2 text-[12px] font-normal text-stone-500">AIの提案です。営業日・料金・混雑は公式サイトで確認してください。</p></>}
    </Card>
  );
  if (!demo) {
    const dest = data.spots.filter((s) => s.group === "destination"), home = data.spots.filter((s) => s.group === "home");
    const Sp = ({ s }: { s: Spot }) => <div><SpotItem x={{ n: s.name, how: s.note, stay: s.kind === "cafe" ? 40 : s.kind === "coworking" ? 60 : 15, d: "" }} st="" /><SpotLink s={s} /></div>;
    return (
      <>
        {searchCard}
        <Card title="立ち寄りおすすめ＆予約" right="Places API" className="mt-4">
          {data.spots.length === 0 && <p className="text-[13px] font-normal text-stone-500">おすすめスポットはありません。</p>}
          {dest.length > 0 && <p className="text-[13px]">周辺のおすすめスポット</p>}{dest.map((s) => <Sp key={s.id} s={s} />)}
          {home.length > 0 && <p className="mt-4 text-[13px]">帰り道の買い物スポット</p>}{home.map((s) => <Sp key={s.id} s={s} />)}
        </Card>
      </>
    );
  }
  const list: Spot0[] = (SPOTS[stn] || []).filter((x) => cat === "すべて" || x.c === cat);
  return (
    <>
      {searchCard}
      <Card title="駅の周辺" right={`${stn}駅`} className="mt-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">{Object.keys(SPOTS).map((k) => <button key={k} onClick={() => { setStn(k); setRes(null); }} className={k === stn ? "chip-on" : "chip"}>{k}駅</button>)}</div>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">{CATS.map((k) => <button key={k} onClick={() => setCat(k)} className={k === cat ? "chip-on" : "chip"}>{k}</button>)}</div>
        {list.length ? list.map((x) => <SpotItem key={x.n} x={x} st={stn} sample={x.s} />) : <p className="py-4 text-center text-[13px] font-normal text-stone-500">このカテゴリのスポットはありません</p>}
        <p className="mt-2 text-[12px] font-normal text-stone-500">徒歩時間は目安です。「サンプル」はデモ用の架空のお店です。</p>
      </Card>
    </>
  );
}


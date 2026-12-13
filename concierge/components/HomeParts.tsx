"use client";
import Link from "next/link";
import { Activity, CalendarDays, Check, ChevronRight, Lightbulb, Mail, MapPin, ShoppingCart, Square } from "lucide-react";
import { useConcierge } from "./ConciergeProvider";
import { Card, chipIcon, Pill, SourceBadge, SpotLink } from "./ui";
import { hhmm } from "@/lib/time";
import type { AgendaItem, Spot } from "@/lib/types";

export const fmtCountdown = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { m: Math.floor(t / 60), s: t % 60 };
};

/** ① AI先回りアドバイスカード */
export function AdviceCard() {
  const { data, now } = useConcierge();
  if (!data) return null;
  const a = data.advice;
  const left = a.leaveAt ? Date.parse(a.leaveAt) - now : null;
  const mins = left == null ? null : Math.ceil(left / 60000);
  const href = a.eventId ? `/navi?e=${encodeURIComponent(a.eventId)}` : "/navi";
  return (
    <Link href={href} className="block rounded-[22px] bg-gradient-to-br from-violet-400 via-indigo-400 to-sky-400 p-[1.5px] shadow-[0_6px_24px_rgba(99,102,241,0.18)]">
      <div className="rounded-[21px] bg-gradient-to-br from-violet-50 via-white to-sky-50 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-2 text-[13px] font-bold text-slate-600">
            <Activity size={16} className="text-violet-500" />
            AI 先回りアドバイス
          </span>
          <ChevronRight size={16} className="text-slate-300" />
        </div>
        {a.leaveAt && left != null ? (
          left > 0 ? (
            <h1 className="text-[22px] font-extrabold leading-snug text-ink">
              ⏰ <span className="tnum">{hhmm(a.leaveAt)}</span>（あと{mins}分後）に出発してください！
            </h1>
          ) : (
            <h1 className="text-[22px] font-extrabold leading-snug text-red-600">🏃 出発時刻です！今すぐ出発してください</h1>
          )
        ) : (
          <h1 className="text-[20px] font-extrabold leading-snug text-ink">{a.eventTitle ? `次の予定: ${a.eventTitle}` : "今日はこのあと予定なし"}</h1>
        )}
        <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">{a.body}</p>
        {a.chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {a.chips.map((c, i) => (
              <Pill key={i} tone="white">
                {chipIcon(c.icon)}
                {c.text}
              </Pill>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}

/** ② 本日の予定 & 移動ナビ */
export function AgendaCard() {
  const { data, now } = useConcierge();
  if (!data) return null;
  return (
    <Card title="本日の予定 ＆ 移動ナビ" icon={<CalendarDays size={18} />} right={<SourceBadge s={data.sources.calendar} />}>
      {data.agenda.length === 0 && <p className="text-sm text-slate-400">今日の予定はありません。</p>}
      <ol className="space-y-4">
        {data.agenda.map((a) => (
          <AgendaRow key={a.event.id} a={a} past={Date.parse(a.event.end) < now} />
        ))}
      </ol>
    </Card>
  );
}

function AgendaRow({ a, past }: { a: AgendaItem; past: boolean }) {
  const { event: e, route: r } = a;
  const walk = r?.steps[0]?.kind === "walk" ? r.steps[0] : undefined;
  const train = r?.steps.find((s) => s.kind !== "walk");
  return (
    <li className={`relative pl-5 ${past ? "opacity-50" : ""}`}>
      <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-brand-500" />
      <p className="text-[15px] font-bold text-ink">
        <span className="tnum mr-2">{e.allDay ? "終日" : hhmm(e.start)}</span>
        {e.title}
      </p>
      {e.location && <p className="mt-0.5 pl-1 text-xs text-slate-400">{e.location}</p>}
      {r && (
        <Link href={`/navi?e=${encodeURIComponent(e.id)}`} className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] text-slate-700">
          {walk && <span>🚶 {walk.to ?? "最寄り駅"}まで徒歩{walk.minutes}分</span>}
          {train && (
            <>
              <span className="text-slate-300">→</span>
              <span>🚆 {hhmm(train.startAt)}発 {train.line}</span>
            </>
          )}
          <span className="text-slate-300">→</span>
          <span>{hhmm(r.arriveAt)}着（所要{r.totalMinutes}分）</span>
        </Link>
      )}
      <div className="mt-2 flex flex-col items-start gap-1.5">
        {a.exit && (
          <Pill>
            <Lightbulb size={13} className="text-amber-500" />
            <span><b>最速ルート:</b> {a.exit.headline}</span>
          </Pill>
        )}
        {a.mailNotes.map((n, i) => (
          <Pill key={i}>
            <Mail size={13} className="text-slate-400" />
            <span><b>Gmail連携:</b> {n}</span>
          </Pill>
        ))}
      </div>
    </li>
  );
}

export function SpotCard({ s }: { s: Spot }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <p className="text-[14.5px] font-bold text-ink">
        {s.label && <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 align-middle text-[11px] text-white">{s.label}</span>}
        {s.name}
      </p>
      <p className="mt-0.5 text-xs text-slate-500">{s.note}</p>
      <SpotLink s={s} />
    </div>
  );
}

/** ③ 立ち寄りおすすめ & 予約 */
export function SpotsCard({ limit }: { limit?: number }) {
  const { data } = useConcierge();
  if (!data) return null;
  const list = limit ? data.spots.slice(0, limit) : data.spots;
  const dest = list.filter((s) => s.group === "destination");
  const home = list.filter((s) => s.group === "home");
  return (
    <Card title="立ち寄りおすすめ＆予約" icon={<MapPin size={18} />} right={<>Places API · <SourceBadge s={data.sources.places} /></>}>
      {list.length === 0 && <p className="text-sm text-slate-400">おすすめスポットはありません。</p>}
      {dest.length > 0 && <p className="mb-2 text-[13px] font-semibold text-slate-700">周辺のおすすめスポット（次の移動に便利 / 予約可能）</p>}
      <div className="space-y-2.5">{dest.map((s) => <SpotCard key={s.id} s={s} />)}</div>
      {home.length > 0 && <p className="mb-2 mt-4 text-[13px] font-semibold text-slate-700">帰り道の買い物スポット</p>}
      <div className="space-y-2.5">{home.map((s) => <SpotCard key={s.id} s={s} />)}</div>
    </Card>
  );
}

/** ④ 冷蔵庫の買い物リスト */
export function ShoppingCard() {
  const { data, toggleItem } = useConcierge();
  if (!data) return null;
  return (
    <Card title="冷蔵庫の買い物リスト" icon={<ShoppingCart size={18} />} right={<>Supabase連動 · <SourceBadge s={data.sources.shopping} /></>}>
      {data.shopping.length === 0 && <p className="text-sm text-slate-400">未購入のものはありません 🎉</p>}
      <ul className="space-y-1">
        {data.shopping.map((s) => (
          <li key={s.id}>
            <button onClick={() => toggleItem(s.id)} className="flex w-full items-center gap-3 rounded-lg py-2 text-left active:bg-slate-50">
              <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 ${s.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 text-transparent"}`}>
                {s.done ? <Check size={14} strokeWidth={3} /> : <Square size={0} />}
              </span>
              <span className={`text-[15px] ${s.done ? "text-slate-300 line-through" : "text-ink"}`}>
                {s.name}
                {s.quantity > 0 && <span className="ml-1 text-slate-500">({s.quantity}{s.unit})</span>}
                {s.note && <span className="text-slate-400"> - {s.note}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {data.shoppingHint && data.shopping.some((s) => !s.done) && <div className="mt-2"><Pill>{data.shoppingHint}</Pill></div>}
    </Card>
  );
}

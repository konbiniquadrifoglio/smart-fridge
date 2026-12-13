"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ChevronLeft, Footprints, MapPin, Star, Train, Mail } from "lucide-react";
import { useConcierge } from "@/components/ConciergeProvider";
import { fmtCountdown, SpotCard } from "@/components/HomeParts";
import { ExitMap, StationMap } from "@/components/Maps";
import { Card } from "@/components/ui";
import { hhmm } from "@/lib/time";
import type { RouteStep } from "@/lib/types";

function stepLine(s: RouteStep) {
  if (s.kind === "walk") return `${s.to ?? "目的地"}へ徒歩${s.minutes}分（${hhmm(s.startAt)}発）`;
  return `${hhmm(s.startAt)}発 ${s.line ?? ""}${s.to ? `（${s.to}着 ${hhmm(s.endAt)}）` : ""}`;
}

function Navi() {
  const { data, now } = useConcierge();
  const q = useSearchParams().get("e");
  const [pick, setPick] = useState<{ id: string; i: number }>({ id: "", i: 0 });
  if (!data) return <p className="py-24 text-center text-sm text-slate-400">読み込み中…</p>;
  const item = data.agenda.find((a) => a.event.id === (q ?? data.focusEventId) && a.route) ?? data.agenda.find((a) => a.route);
  if (!item?.route) {
    return (
      <div className="p-6 text-center text-sm text-slate-500">
        経路を計算できる予定がありません。<br />場所つきの予定をGoogleカレンダーに登録すると、出発リミットを案内します。
      </div>
    );
  }
  const { route: r, event: e } = item;
  const options = item.exits?.length ? item.exits : item.exit ? [item.exit] : [];
  const idx = pick.id === e.id ? Math.min(pick.i, options.length - 1) : 0;
  const exit = options[idx];
  const left = Date.parse(r.departAt) - now;
  const over = left <= 0;
  const cd = fmtCountdown(left);
  const urgent = !over && left < 180000;
  const spots = data.spots.filter((s) => s.group === "destination");
  const tone = over ? "border-red-300 bg-red-50" : urgent ? "border-orange-300 bg-orange-50" : "border-amber-300 bg-amber-50/70";

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] text-slate-700">
        <MapPin size={14} className="text-brand-500" />
        現在地: {r.originLabel} <span className="text-brand-500">→</span> 目的地: {r.destLabel}
      </div>

      <section className={`rounded-2xl border-2 p-4 shadow-sm ${tone}`}>
        <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-700">
          <AlertTriangle size={16} className="text-amber-500" />
          出発リミットカウントダウン
        </h2>
        {over ? (
          <p className="my-3 text-center text-[22px] font-extrabold text-red-600">出発時刻を過ぎました</p>
        ) : (
          <p className="my-3 text-center text-[17px] font-bold text-ink">
            出発まで あと <span className={`tnum text-[40px] font-extrabold ${urgent ? "text-red-600" : "text-brand-600"}`}>{cd.m}</span>分
            <span className={`tnum ml-1.5 text-[40px] font-extrabold ${urgent ? "text-red-600" : "text-brand-600"}`}>{String(cd.s).padStart(2, "0")}</span>秒
          </p>
        )}
        <p className="text-center text-[14px] font-bold text-ink">
          {hhmm(r.departAt)} までにここを出れば {hhmm(e.start)} に間に合います！
        </p>
        <ol className="mt-3 space-y-1.5 border-t border-amber-200 pt-3 text-[12.5px] text-slate-700">
          {r.steps.map((s, i) => (
            <li key={i} className="flex items-start gap-2">
              {s.kind === "walk" ? <Footprints size={15} className="mt-0.5 shrink-0 text-brand-500" /> : <Train size={15} className="mt-0.5 shrink-0 text-rose-500" />}
              <span>{stepLine(s)}</span>
            </li>
          ))}
          <li className="flex items-center gap-2 font-semibold"><MapPin size={15} className="shrink-0 text-emerald-600" />{hhmm(r.arriveAt)} 到着</li>
        </ol>
      </section>

      {exit ? (
        <Card title="駅口＆出口案内" icon={<Train size={18} />} right={exit.aiEstimated ? "AI推定・現地表示を優先" : undefined}>
          {options.length > 1 && (
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="降車駅・出口の候補">
              {options.map((o, i) => (
                <button key={i} role="tab" aria-selected={i === idx} onClick={() => setPick({ id: e.id, i })}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-left text-[12px] ${i === idx ? "border-brand-500 bg-brand-500 text-white" : "border-slate-200 bg-white text-slate-600"}`}>
                  <b>{o.station.replace(/駅$/, "")}・{o.exit}</b>
                  {i === 0 && <span className="ml-1 opacity-80">★</span>}
                </button>
              ))}
            </div>
          )}
          {exit.note && <p className="mb-2 text-[12px] font-semibold text-amber-700">💡 {exit.note}</p>}
          <StationMap name={exit.station} />
          <h3 className="mb-2 mt-3 flex items-start gap-2 text-[14.5px] font-bold text-ink">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[10px] text-white">M</span>
            {exit.station}（{exit.line}）→【{exit.exit}】{r.destLabel}{(exit.walkMinutes ?? 0) <= 2 ? "直結" : `まで徒歩${exit.walkMinutes}分`}
          </h3>
          <div className="flex gap-3">
            <ol className="flex-1 list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-slate-700">
              {(exit.walkSteps.length ? exit.walkSteps : [`${exit.line}${exit.station}で降車`, `【${exit.exit}】へ進む`]).map((t, i) => <li key={i}>{t}</li>)}
            </ol>
            <div className="w-[120px] shrink-0"><ExitMap exit={exit.exit} dest={r.destLabel.slice(0, 6)} /></div>
          </div>
          {exit.carHint && <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600">🚃 おすすめ乗車位置: {exit.carHint}</p>}
        </Card>
      ) : (
        <Card title="駅口＆出口案内" icon={<Train size={18} />}>
          <p className="text-sm text-slate-400">出口情報は取得できませんでした（Gemini未接続、または推定の確度が低い場合は表示しません）。</p>
        </Card>
      )}

      {spots.length > 0 && (
        <Card title="目的地周辺の予約可能なスポット" icon={<Star size={18} className="fill-amber-400 text-amber-400" />}>
          <div className="grid grid-cols-1 gap-2.5">{spots.map((s) => <SpotCard key={s.id} s={s} />)}</div>
        </Card>
      )}

      {(item.related || item.mailNotes.length > 0) && (
        <Card title={`関連メール${item.related ? `（${item.related.from}より）` : ""}`} icon={<Mail size={18} />}>
          {item.related && <p className="text-[13.5px] leading-relaxed text-slate-700">「{item.related.quote}」</p>}
          {item.mailNotes.map((n, i) => <p key={i} className="mt-1 text-[12.5px] text-slate-500">・{n}</p>)}
        </Card>
      )}
    </div>
  );
}

export default function NaviPage() {
  const { now } = useConcierge();
  return (
    <>
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/70 bg-white/90 px-3 pb-3 pt-4 backdrop-blur">
        <Link href="/" className="flex items-center gap-1 text-[17px] font-bold text-ink">
          <ChevronLeft className="text-brand-500" />
          AIコンシェルジュ - 移動ナビ
        </Link>
        <span className="tnum text-[13px] text-slate-500">{hhmm(now)}</span>
      </header>
      <Suspense fallback={null}>
        <Navi />
      </Suspense>
    </>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, Mail, MapPin, RefreshCw, Settings, ShoppingCart, TrainFront } from "lucide-react";
import { useConcierge } from "./ConciergeProvider";
import { usePlan } from "./PlanProvider";
import { hm } from "@/lib/planner";

const TABS = [
  { href: "/", icon: Home, label: "ホーム", title: "ホーム", sub: "今日のおでかけのまとめ" },
  { href: "/navi", icon: TrainFront, label: "おでかけ", title: "おでかけ", sub: "カレンダーの予定から、乗る電車と時間を組みました" },
  { href: "/calendar", icon: CalendarDays, label: "予定", title: "予定", sub: "Googleカレンダー" },
  { href: "/mail", icon: Mail, label: "メール", title: "メール", sub: "予定に関係するメールを拾います" },
  { href: "/spots", icon: MapPin, label: "スポット", title: "スポット", sub: "駅の周辺・観光地を探す" },
  { href: "/shopping", icon: ShoppingCart, label: "買い物", title: "買い物", sub: "冷蔵庫の買い物リスト" },
];
const settingsTab = { title: "設定", sub: "連携とデータソース" };

export function AppShell({ children }: { children: React.ReactNode }) {
  const p = usePathname();
  const { data, loading, refresh, geoFallback } = useConcierge();
  const { demo, clock, shift, resetClock } = usePlan();
  const on = (href: string) => (href === "/" ? p === "/" : p.startsWith(href));
  const cur = TABS.find((t) => on(t.href)) ?? settingsTab;
  const sec = Math.floor((clock % 1) * 60);
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-32">
      {demo && (
        <div className="safe-top flex flex-wrap items-center justify-center gap-1.5 bg-leaf-700 px-3 py-1.5 text-[11.5px] text-leaf-100">
          <b className="text-gold-light">DEMO</b>仮想時刻
          <span className="tnum text-[13px] text-white">{hm(clock)}:{String(sec).padStart(2, "0")}</span>
          {[["−10分", -10], ["+10分", 10]].map(([l, m]) => (
            <button key={l} onClick={() => shift(m as number)} className="rounded-full border border-gold-light/50 bg-white/10 px-2.5 py-0.5 text-white">{l}</button>
          ))}
          <button onClick={resetClock} className="rounded-full border border-gold-light/50 bg-white/10 px-2.5 py-0.5 text-white">戻す</button>
        </div>
      )}
      <header className={`sticky top-0 z-30 bg-gradient-to-br from-[#2a5247] via-leaf-600 to-leaf-700 px-4 pb-3 shadow-[0_1px_0_#B8934A,0_6px_18px_-10px_rgba(22,44,39,.6)] ${demo ? "pt-3" : "safe-top pt-4"}`}>
        <div className="flex items-center justify-between gap-2">
          <h1 className="whitespace-nowrap text-[21px] tracking-wide text-white">{cur.title}</h1>
          <div className="flex items-center gap-2">
            <button onClick={refresh} aria-label="更新" className="grid h-10 w-10 place-items-center rounded-full border border-gold-light/50 bg-gold-light/15 text-gold-light">
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            </button>
            <Link href="/settings" aria-label="設定" className="grid h-10 w-10 place-items-center rounded-full border border-gold-light/50 bg-gold-light/15 text-gold-light">
              <Settings size={19} />
            </Link>
          </div>
        </div>
        <p className="mt-0.5 text-[12.5px] font-normal text-gold-light">{cur.sub}</p>
        {!demo && data && cur !== settingsTab && <p className="text-[11.5px] font-normal text-white/70">📍 {data.area}</p>}
        {!demo && geoFallback && !loading && <p className="mt-1 text-[11px] font-normal text-amber-200">位置情報を取得できないため、光が丘駅付近を仮の現在地にしています。</p>}
      </header>
      <main className="px-4 pt-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-safe">
        <ul className="mx-auto mb-1.5 flex max-w-md rounded-[28px] border border-white/70 bg-white/85 px-1 py-0.5 shadow-[0_10px_30px_-8px_rgba(30,25,10,.28),0_0_0_.5px_rgba(184,147,74,.45)] backdrop-blur-xl">
          {TABS.map(({ href, icon: I, label }) => (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on(href) ? "page" : undefined} className={`flex h-[52px] flex-col items-center justify-center rounded-[24px] text-[10px] tracking-wide ${on(href) ? "bg-leaf-600/10 text-leaf-600" : "text-stone-500"}`}>
                <I size={21} strokeWidth={on(href) ? 2.1 : 1.7} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

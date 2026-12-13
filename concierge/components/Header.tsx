"use client";
import { MapPin, RefreshCw } from "lucide-react";
import { useConcierge } from "./ConciergeProvider";
import { hhmm } from "@/lib/time";

export function Header() {
  const { data, loading, refresh, now, geoFallback } = useConcierge();
  return (
    <header className="safe-top sticky top-0 z-20 border-b border-slate-200/70 bg-white/90 px-4 pb-3 pt-4 backdrop-blur">
      <div className="flex items-center gap-2">
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink">AIコンシェルジュ</h1>
        <button onClick={refresh} aria-label="更新" className="rounded-full p-1.5 text-slate-400 active:bg-slate-100">
          <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
        </button>
      </div>
      <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[12.5px] text-slate-600">
        <MapPin size={14} className="text-slate-400" />
        現在地: {data?.area ?? "取得中…"} <span className="tnum text-slate-400">({hhmm(now)}現在)</span>
      </div>
      {geoFallback && !loading && <p className="mt-1 text-[11px] text-amber-600">位置情報を取得できないため、光が丘駅付近を仮の現在地にしています。</p>}
    </header>
  );
}

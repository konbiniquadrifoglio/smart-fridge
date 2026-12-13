"use client";
import { ExternalLink, Footprints, Info, Train, Umbrella } from "lucide-react";
import type { Advice, SourceState, Spot } from "@/lib/types";

/** カード（細いゴールドの縁取り）。見出しにはゴールドの下線 */
export function Card({ title, right, children, className = "", hl }: { title?: string; icon?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string; hl?: string }) {
  return (
    <section data-hl={hl} className={`surface p-4 ${className}`}>
      {title && (
        <header className="sec-title mb-3 flex items-baseline justify-between gap-2">
          <h2>{title}</h2>
          {right && <span className="text-[12px] font-normal text-stone-500">{right}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

export const chipIcon = (i: Advice["chips"][number]["icon"]) =>
  i === "train" ? <Train size={14} /> : i === "walk" ? <Footprints size={14} /> : i === "umbrella" ? <Umbrella size={14} /> : <Info size={14} />;

export function SourceBadge({ s }: { s: SourceState }) {
  const m = { live: ["LIVE", "bg-leaf-100 text-leaf-600"], demo: ["DEMO", "bg-gold/15 text-gold-dark"], off: ["未接続", "bg-stone-100 text-stone-400"] }[s];
  return <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${m[1]}`}>{m[0]}</span>;
}

export function SpotLink({ s }: { s: Spot }) {
  if (!s.url) return null;
  return (
    <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn-outline mt-2 w-full px-3 py-2 text-[13px]">
      <ExternalLink size={14} />
      {s.urlLabel}
      {s.urlHost && <span className="font-normal text-stone-400">（{s.urlHost}）</span>}
    </a>
  );
}

export function Pin({ on, onClick, long }: { on: boolean; onClick?: () => void; long?: boolean }) {
  const cls = `inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] ${on ? "border border-gold bg-[#f5ead0] text-gold-dark" : "border border-dashed border-gold/65 bg-white text-stone-600"}`;
  const label = on ? (long ? "📌 固定中（タップで解除）" : "📌 固定") : long ? "固定する" : "固定なし";
  return onClick ? <button onClick={onClick} className={cls}>{label}</button> : <span className={cls}>{label}</span>;
}

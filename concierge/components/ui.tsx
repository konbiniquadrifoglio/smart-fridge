"use client";
import Link from "next/link";
import { ExternalLink, Footprints, Train, Umbrella, Info } from "lucide-react";
import type { Advice, SourceState, Spot } from "@/lib/types";

export function Card({ title, icon, right, children, className = "" }: { title?: string; icon?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_12px_rgba(30,50,90,0.05)] ${className}`}>
      {title && (
        <header className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
            <span className="text-brand-500">{icon}</span>
            {title}
          </h2>
          {right && <span className="text-[11px] text-slate-400">{right}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Pill({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "white" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] ${tone === "white" ? "border-slate-200 bg-white/80" : "border-slate-200 bg-slate-50"} text-slate-700`}>
      {children}
    </span>
  );
}

export const chipIcon = (i: Advice["chips"][number]["icon"]) =>
  i === "train" ? <Train size={14} /> : i === "walk" ? <Footprints size={14} /> : i === "umbrella" ? <Umbrella size={14} /> : <Info size={14} />;

export function SourceBadge({ s }: { s: SourceState }) {
  const m = { live: ["LIVE", "bg-emerald-50 text-emerald-600"], demo: ["DEMO", "bg-amber-50 text-amber-600"], off: ["未接続", "bg-slate-100 text-slate-400"] }[s];
  return <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${m[0] === "LIVE" ? m[1] : m[1]}`}>{m[0]}</span>;
}

export function SpotLink({ s }: { s: Spot }) {
  if (!s.url) return null;
  return (
    <a href={s.url} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-[13px] font-semibold text-brand-600 active:bg-brand-100">
      <ExternalLink size={14} />
      {s.urlLabel}
      {s.urlHost && <span className="font-normal text-slate-400">（{s.urlHost}）</span>}
    </a>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href}>{children}</Link>;
}

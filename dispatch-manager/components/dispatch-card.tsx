"use client";
import Link from "next/link";
import { AlertTriangle, CalendarClock, Car, MapPin, Package, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, relativeDays } from "@/lib/dates";
import { cn, isUrgent, materialProgress, STATUS_STYLE } from "@/lib/utils";
import type { Dispatch, Worker } from "@/lib/types";

export function DispatchCard({ d, workers, onCycle }: { d: Dispatch; workers: Worker[]; onCycle?: () => void }) {
  const urgent = isUrgent(d);
  const { total, done } = materialProgress(d);
  const assigned = d.assigned_worker_ids.map((id) => workers.find((w) => w.id === id)).filter(Boolean) as Worker[];
  const rel = relativeDays(d.work_date);

  return (
    <Card className={cn("relative overflow-hidden", urgent && "border-red-300 ring-1 ring-red-200")}>
      <span className={cn("absolute inset-y-0 left-0 w-1.5", STATUS_STYLE[d.status].bar)} />
      <div className="py-3.5 pl-5 pr-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/dispatches/${d.id}`} className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <CalendarClock className="h-4 w-4 shrink-0 text-indigo-600" />
              <span>{formatDate(d.work_date)}</span>
              {rel && <span className={cn("text-xs font-semibold", urgent ? "text-red-600" : "text-slate-400")}>{rel}</span>}
            </div>
            <div className="mt-1 truncate text-base font-bold text-slate-900">{d.site_name || "（現場名未入力）"}</div>
          </Link>
          {/* タップでステータスを順送り（未手配→調整中→手配済） */}
          <button type="button" onClick={onCycle} className="-m-1.5 shrink-0 rounded-full p-1.5" aria-label={`ステータス: ${d.status}。タップで変更`}>
            <StatusBadge status={d.status} />
          </button>
        </div>

        <Link href={`/dispatches/${d.id}`} className="mt-2 block space-y-1.5 text-[13px] text-slate-500">
          {d.address && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{d.address}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={cn("inline-flex items-center gap-1", d.parking_status === "要確認" && "font-semibold text-amber-600", d.parking_status === "なし" && "font-semibold text-red-600")}>
              <Car className="h-3.5 w-3.5" />駐車 {d.parking_status}
            </span>
            {total > 0 && (
              <span className={cn("inline-flex items-center gap-1", done < total && "font-semibold text-slate-700")}>
                <Package className="h-3.5 w-3.5" />材料 {done}/{total}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {assigned.length ? assigned.map((w) => w.name).join("・") : <b className="font-semibold text-red-600">職人未割当</b>}
            </span>
          </div>
          {urgent && (
            <div className="flex items-center gap-1 text-xs font-bold text-red-600">
              <AlertTriangle className="h-3.5 w-3.5" />作業日が近いのに手配が完了していません
            </div>
          )}
        </Link>
      </div>
    </Card>
  );
}

"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { DispatchCard } from "@/components/dispatch-card";
import { useDispatches, useWorkers } from "@/lib/use-data";
import { updateDispatch } from "@/lib/db";
import { ymd } from "@/lib/dates";
import { cn, STATUS_STYLE } from "@/lib/utils";
import { STATUSES, type Dispatch, type Status } from "@/lib/types";

const WD = ["日", "月", "火", "水", "木", "金", "土"];

export default function CalendarPage() {
  const { data: dispatches } = useDispatches();
  const { data: workers } = useWorkers();
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(ymd(today));

  const byDay = useMemo(() => {
    const m = new Map<string, Dispatch[]>();
    for (const d of dispatches) {
      if (!d.work_date) continue;
      const k = ymd(new Date(d.work_date));
      m.set(k, [...(m.get(k) ?? []), d]);
    }
    return m;
  }, [dispatches]);

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const rows = cells.length / 7;
  const sel = byDay.get(selected) ?? [];
  const undated = dispatches.filter((d) => !d.work_date && d.status !== "手配済");
  const move = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));

  function cycle(d: Dispatch) {
    updateDispatch(d.id, { status: STATUSES[(STATUSES.indexOf(d.status) + 1) % STATUSES.length] });
  }

  return (
    <>
      <PageHeader title="カレンダー" />
      <main className="space-y-4 px-4 py-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <button onClick={() => move(-1)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-slate-100" aria-label="前の月">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="text-base font-bold text-slate-900">
              {cursor.getFullYear()}年{cursor.getMonth() + 1}月
            </div>
            <button onClick={() => move(1)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-slate-100" aria-label="次の月">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
            {WD.map((w, i) => (
              <div key={w} className={cn("py-1", i === 0 && "text-red-400", i === 6 && "text-blue-400")}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1">
            {cells.slice(0, rows * 7).map((d) => {
              const k = ymd(d);
              const items = byDay.get(k) ?? [];
              const inMonth = d.getMonth() === cursor.getMonth();
              const isSel = k === selected;
              const isToday = k === ymd(today);
              const statuses = STATUSES.filter((s) => items.some((i) => i.status === s));
              return (
                <button
                  key={k}
                  onClick={() => setSelected(k)}
                  className={cn("flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-sm", !inMonth && "text-slate-300", isSel && "bg-indigo-600 font-bold text-white", !isSel && isToday && "bg-indigo-50 font-bold text-indigo-700")}
                  aria-label={`${d.getMonth() + 1}月${d.getDate()}日 ${items.length}件`}
                  aria-pressed={isSel}
                >
                  <span>{d.getDate()}</span>
                  <span className="flex h-1.5 gap-0.5">
                    {statuses.map((s: Status) => (
                      <span key={s} className={cn("h-1.5 w-1.5 rounded-full", isSel ? "bg-white" : STATUS_STYLE[s].dot)} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-700">
            {Number(selected.slice(5, 7))}月{Number(selected.slice(8))}日の手配（{sel.length}件）
          </h2>
          {sel.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-400">この日の案件はありません</p>
          ) : (
            sel.map((d) => <DispatchCard key={d.id} d={d} workers={workers} onCycle={() => cycle(d)} />)
          )}
        </section>

        {undated.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-amber-700">日付未定の案件（{undated.length}件）</h2>
            {undated.map((d) => <DispatchCard key={d.id} d={d} workers={workers} onCycle={() => cycle(d)} />)}
          </section>
        )}
      </main>
    </>
  );
}

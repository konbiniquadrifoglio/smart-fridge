"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { DispatchCard } from "@/components/dispatch-card";
import { Button } from "@/components/ui/button";
import { useDispatches, useWorkers } from "@/lib/use-data";
import { updateDispatch } from "@/lib/db";
import { cn, isUrgent, STATUS_STYLE } from "@/lib/utils";
import { STATUSES, type Status } from "@/lib/types";

type Filter = "all" | Status;

export default function BoardPage() {
  const { data: dispatches, loading, error } = useDispatches();
  const { data: workers } = useWorkers();
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const c: Record<Status, number> = { 未手配: 0, 調整中: 0, 手配済: 0 };
    dispatches.forEach((d) => c[d.status]++);
    return c;
  }, [dispatches]);
  const urgentCount = useMemo(() => dispatches.filter((d) => isUrgent(d)).length, [dispatches]);

  const list = useMemo(() => {
    const rows = filter === "all" ? dispatches : dispatches.filter((d) => d.status === filter);
    // 未完了を日付順で先、手配済は後ろ
    return [...rows].sort((a, b) => {
      const fa = a.status === "手配済" ? 1 : 0;
      const fb = b.status === "手配済" ? 1 : 0;
      if (fa !== fb) return fa - fb;
      return (a.work_date ?? "9999").localeCompare(b.work_date ?? "9999");
    });
  }, [dispatches, filter]);

  function cycle(id: string, s: Status) {
    const next = STATUSES[(STATUSES.indexOf(s) + 1) % STATUSES.length];
    updateDispatch(id, { status: next });
  }

  return (
    <>
      <PageHeader
        title="手配ボード"
        right={
          <Button asChild size="sm" className="px-3.5">
            <Link href="/dispatches/new">
              <Plus className="h-4 w-4" />新規
            </Link>
          </Button>
        }
      />
      <main className="space-y-4 px-4 py-4">
        {urgentCount > 0 && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700" role="alert">
            ⚠ 手配漏れの恐れ：3日以内で未完了の案件が {urgentCount} 件
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(filter === s ? "all" : s)}
              className={cn(
                "rounded-2xl border px-2 py-3 text-center transition",
                STATUS_STYLE[s].badge,
                filter === s ? "ring-2 ring-indigo-500 ring-offset-1" : "opacity-90",
              )}
              aria-pressed={filter === s}
            >
              <div className="text-2xl font-extrabold leading-none">{counts[s]}</div>
              <div className="mt-1 text-xs font-bold">{s}</div>
            </button>
          ))}
        </div>

        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">読み込み中…</p>
        ) : list.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-500">{filter === "all" ? "手配案件がまだありません" : `「${filter}」の案件はありません`}</p>
            {filter === "all" && (
              <Button asChild className="mt-4">
                <Link href="/dispatches/new">最初の案件を登録する</Link>
              </Button>
            )}
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((d) => (
              <li key={d.id}>
                <DispatchCard d={d} workers={workers} onCycle={() => cycle(d.id, d.status)} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

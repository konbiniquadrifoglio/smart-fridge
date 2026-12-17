"use client";
import { useState } from "react";
import { Phone, Plus, StickyNote } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useDispatches, useWorkers } from "@/lib/use-data";
import { createWorker, deleteWorker, updateWorker } from "@/lib/db";
import type { Worker, WorkerInput } from "@/lib/types";

const EMPTY: WorkerInput = { name: "", company: "", phone: "", role: "", note: "" };

export default function WorkersPage() {
  const { data: workers, loading } = useWorkers();
  const { data: dispatches } = useDispatches();
  const [editing, setEditing] = useState<Worker | "new" | null>(null);
  const [v, setV] = useState<WorkerInput>(EMPTY);
  const [err, setErr] = useState<string | null>(null);

  function open(w: Worker | "new") {
    setEditing(w);
    setErr(null);
    setV(w === "new" ? EMPTY : { name: w.name, company: w.company, phone: w.phone, role: w.role, note: w.note });
  }

  async function save() {
    if (!v.name.trim()) return setErr("名前を入力してください");
    try {
      if (editing === "new") await createWorker(v);
      else if (editing) await updateWorker(editing.id, v);
      setEditing(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存に失敗しました");
    }
  }

  async function remove() {
    if (editing && editing !== "new" && confirm(`${editing.name} さんを削除しますか？\n割り当て済みの案件からも外れます。`)) {
      await deleteWorker(editing.id);
      setEditing(null);
    }
  }

  const upcoming = (id: string) => dispatches.filter((d) => d.status !== "手配済" && d.assigned_worker_ids.includes(id)).length;
  const set = (k: keyof WorkerInput, val: string) => setV((p) => ({ ...p, [k]: val }));

  return (
    <>
      <PageHeader
        title="職人一覧"
        right={
          <Button size="sm" className="px-3.5" onClick={() => open("new")}>
            <Plus className="h-4 w-4" />追加
          </Button>
        }
      />
      <main className="space-y-3 px-4 py-4">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">読み込み中…</p>
        ) : workers.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-500">職人・手配先がまだ登録されていません</p>
            <Button className="mt-4" onClick={() => open("new")}>最初の職人を登録する</Button>
          </div>
        ) : (
          workers.map((w) => (
            <Card key={w.id} className="p-4">
              <div className="flex items-start gap-3">
                <button onClick={() => open(w)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">{w.name}</span>
                    {w.role && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">{w.role}</span>}
                  </div>
                  {w.company && <div className="mt-0.5 text-sm text-slate-500">{w.company}</div>}
                  {w.note && (
                    <div className="mt-1.5 flex items-start gap-1 text-xs text-slate-400">
                      <StickyNote className="mt-0.5 h-3 w-3 shrink-0" />
                      <span className="line-clamp-2">{w.note}</span>
                    </div>
                  )}
                  <div className="mt-1.5 text-xs font-semibold text-slate-400">未完了の担当案件 {upcoming(w.id)}件</div>
                </button>
                {w.phone && (
                  <a href={`tel:${w.phone.replace(/[^\d+]/g, "")}`} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700" aria-label={`${w.name}に電話`}>
                    <Phone className="h-5 w-5" />
                  </a>
                )}
              </div>
            </Card>
          ))
        )}
      </main>

      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === "new" ? "職人を追加" : "職人を編集"}>
        <div className="space-y-4 pb-2">
          <Field label="名前 *"><Input value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="会社・屋号"><Input value={v.company} onChange={(e) => set("company", e.target.value)} /></Field>
          <Field label="電話番号"><Input type="tel" inputMode="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="職種"><Input value={v.role} onChange={(e) => set("role", e.target.value)} placeholder="例）電気 / 内装 / 塗装" /></Field>
          <Field label="メモ"><Textarea value={v.note} onChange={(e) => set("note", e.target.value)} /></Field>
          {err && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{err}</p>}
          <Button className="w-full" onClick={save}>保存</Button>
          {editing !== "new" && <Button variant="ghost" className="w-full text-red-600 hover:bg-red-50" onClick={remove}>削除</Button>}
        </div>
      </Sheet>
    </>
  );
}

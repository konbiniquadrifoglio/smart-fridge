"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { AiImport } from "@/components/ai-import";
import { createDispatch, deleteDispatch, updateDispatch } from "@/lib/db";
import { fromLocalInput, toLocalInput } from "@/lib/dates";
import { cn, emptyDispatch, STATUS_STYLE } from "@/lib/utils";
import { PARKING, SOURCES, STATUSES, type AnalyzeResult, type DispatchInput, type Source, type Worker } from "@/lib/types";

function Segmented<T extends string>({ value, options, onChange, colorize }: { value: T; options: readonly T[]; onChange: (v: T) => void; colorize?: (v: T) => string }) {
  return (
    <div className="flex gap-1.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={cn(
            "h-11 flex-1 rounded-xl border px-1 text-sm font-semibold transition",
            value === o ? (colorize?.(o) ?? "border-indigo-600 bg-indigo-600 text-white") : "border-slate-200 bg-white text-slate-500",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function DispatchForm({ id, initial, workers }: { id?: string; initial?: DispatchInput; workers: Worker[] }) {
  const router = useRouter();
  const [v, setV] = useState<DispatchInput>(initial ?? emptyDispatch());
  const [newMaterial, setNewMaterial] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [aiApplied, setAiApplied] = useState(false);

  const set = <K extends keyof DispatchInput>(k: K, val: DispatchInput[K]) => setV((p) => ({ ...p, [k]: val }));

  function applyAi(r: AnalyzeResult, fallbackSource: Source) {
    setV((p) => ({
      ...p,
      site_name: r.site_name ?? p.site_name,
      address: r.address ?? p.address,
      work_date: r.work_date && !isNaN(new Date(r.work_date).getTime()) ? new Date(r.work_date).toISOString() : p.work_date,
      client_name: r.client_name ?? p.client_name,
      source: r.source ?? fallbackSource,
      parking_status: r.parking_status ?? p.parking_status,
      parking_note: r.parking_note ?? p.parking_note,
      materials: r.materials.length ? [...p.materials, ...r.materials.map((name) => ({ name, checked: false }))] : p.materials,
      notes: r.notes ?? p.notes,
      summary: r.summary ?? p.summary,
    }));
    setAiApplied(true);
  }

  function addMaterial() {
    const name = newMaterial.trim();
    if (!name) return;
    set("materials", [...v.materials, { name, checked: false }]);
    setNewMaterial("");
  }

  function toggleWorker(wid: string) {
    set("assigned_worker_ids", v.assigned_worker_ids.includes(wid) ? v.assigned_worker_ids.filter((x) => x !== wid) : [...v.assigned_worker_ids, wid]);
  }

  async function save() {
    if (!v.site_name.trim()) {
      setErr("現場名を入力してください");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      if (id) await updateDispatch(id, v);
      else await createDispatch(v);
      router.push("/");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存に失敗しました");
      setSaving(false);
    }
  }

  async function remove() {
    if (!id || !confirm("この案件を削除しますか？")) return;
    await deleteDispatch(id);
    router.push("/");
  }

  return (
    <div className="space-y-5 px-4 py-4">
      {!id && <AiImport onResult={applyAi} />}
      {aiApplied && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          AIが入力しました。内容を確認して、必要なら修正してから保存してください。
        </p>
      )}
      {v.summary && (
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">
          <div className="mb-1 text-xs font-semibold text-slate-400">AI要約</div>
          {v.summary}
        </div>
      )}

      <Field label="ステータス">
        <Segmented value={v.status} options={STATUSES} onChange={(s) => set("status", s)} colorize={(s) => cn("border", STATUS_STYLE[s].badge, "ring-2 ring-offset-1 ring-indigo-500")} />
      </Field>

      <Field label="現場名 *">
        <Input value={v.site_name} onChange={(e) => set("site_name", e.target.value)} placeholder="例）〇〇マンション 302号室" />
      </Field>
      <Field label="住所">
        <Input value={v.address} onChange={(e) => set("address", e.target.value)} placeholder="例）東京都世田谷区…" />
      </Field>
      <Field label="作業日時">
        <Input type="datetime-local" value={toLocalInput(v.work_date)} onChange={(e) => set("work_date", fromLocalInput(e.target.value))} />
      </Field>
      <Field label="元請け・依頼主">
        <Input value={v.client_name} onChange={(e) => set("client_name", e.target.value)} />
      </Field>
      <Field label="連絡の受信元">
        <Segmented value={v.source} options={SOURCES} onChange={(s) => set("source", s)} />
      </Field>

      <Field label="駐車場">
        <Segmented
          value={v.parking_status}
          options={PARKING}
          onChange={(s) => set("parking_status", s)}
          colorize={(s) => (s === "あり" ? "border-emerald-300 bg-emerald-50 text-emerald-700" : s === "なし" ? "border-red-300 bg-red-50 text-red-700" : "border-amber-300 bg-amber-50 text-amber-700")}
        />
      </Field>
      <Input value={v.parking_note} onChange={(e) => set("parking_note", e.target.value)} placeholder="駐車場の補足（台数・場所・有料など）" />

      <section className="space-y-2">
        <div className="text-xs font-semibold text-slate-500">材料・持ち物チェック</div>
        <ul className="space-y-1.5">
          {v.materials.map((m, i) => (
            <li key={i} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white pl-3">
              <input
                type="checkbox"
                checked={m.checked}
                onChange={(e) => set("materials", v.materials.map((x, j) => (j === i ? { ...x, checked: e.target.checked } : x)))}
                className="h-5 w-5 accent-indigo-600"
                aria-label={`${m.name} 準備済み`}
              />
              <span className={cn("flex-1 py-3 text-sm", m.checked && "text-slate-400 line-through")}>{m.name}</span>
              <button type="button" onClick={() => set("materials", v.materials.filter((_, j) => j !== i))} className="grid h-11 w-11 place-items-center text-slate-400" aria-label="削除">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Input
            value={newMaterial}
            onChange={(e) => setNewMaterial(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addMaterial();
              }
            }}
            placeholder="材料を追加"
          />
          <Button type="button" variant="soft" size="icon" onClick={addMaterial} aria-label="追加" className="h-12 w-12 shrink-0">
            <Plus className="h-5 w-5" />
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <div className="text-xs font-semibold text-slate-500">手配する職人</div>
        {workers.length === 0 ? (
          <p className="rounded-xl bg-slate-100 p-3 text-xs text-slate-500">職人が未登録です。「職人一覧」タブから追加してください。</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {workers.map((w) => {
              const on = v.assigned_worker_ids.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => toggleWorker(w.id)}
                  aria-pressed={on}
                  className={cn("h-11 rounded-full border px-4 text-sm font-semibold", on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600")}
                >
                  {w.name}
                  {w.role && <span className={cn("ml-1 text-xs", on ? "text-indigo-200" : "text-slate-400")}>{w.role}</span>}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <Field label="メモ・注意事項">
        <Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>

      {err && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{err}</p>}
      <div className="space-y-2 pb-2">
        <Button className="w-full" onClick={save} disabled={saving}>
          {saving ? "保存中…" : id ? "更新する" : "登録する"}
        </Button>
        {id && (
          <Button variant="ghost" className="w-full text-red-600 hover:bg-red-50" onClick={remove}>
            <Trash2 className="h-4 w-4" />この案件を削除
          </Button>
        )}
      </div>
    </div>
  );
}

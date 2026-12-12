"use client";
import { useEffect, useState } from "react";
import { Check, ChevronDown, Minus, Pencil, Plus, Trash2, X, JapaneseYen as Yen } from "lucide-react";
import type { ShoppingItem } from "@/lib/types";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { Avatar, Refrigerator } from "./Pict";
import ScanModal from "./ScanModal";
import QtyEditor from "./QtyEditor";
import { clampQty, defaultQty, fmtQty, guessUnit, qtyStep, unitOf } from "@/lib/qty";
import { guessFood } from "@/lib/guess";
import { formatHM, isToday } from "@/lib/dates";

const DEFAULT_QUICK = ["牛乳", "卵", "食パン", "もやし", "豆腐", "納豆", "ヨーグルト", "玉ねぎ"];
const QUICK_KEY = "sf:quick";
const loadQuick = (): string[] => {
  try {
    const raw = localStorage.getItem(QUICK_KEY);
    const a = raw ? JSON.parse(raw) : null;
    if (Array.isArray(a) && a.every((x) => typeof x === "string")) return a;
  } catch {}
  return DEFAULT_QUICK;
};

/** 買ったあとの「値段・お店」メモ（任意。押さなければ何も聞かれない） */
function PriceNote({ item, stores, onSave }: { item: ShoppingItem; stores: string[]; onSave: (price: number | undefined, store: string) => void }) {
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");
  const [store, setStore] = useState("");
  const has = item.price !== undefined || !!item.store;
  const start = () => {
    setPrice(item.price !== undefined ? String(item.price) : "");
    setStore(item.store ?? "");
    setOpen(true);
  };
  if (!open) {
    return (
      <button onClick={start} className="mt-2 flex h-9 items-center gap-1 rounded-full border border-dashed border-gold/60 px-3 text-sm font-normal text-leaf-700 active:bg-gold/10">
        <Yen className="h-4 w-4" />
        {has ? `${item.price !== undefined ? `${item.price.toLocaleString()}円` : ""}${item.price !== undefined && item.store ? " ・ " : ""}${item.store ?? ""}` : "値段・お店をメモ（任意）"}
      </button>
    );
  }
  return (
    <div className="mt-2 rounded-lg border border-gold/40 bg-white p-3">
      <div className="flex gap-2">
        <label className="flex h-12 w-32 shrink-0 items-center gap-1 rounded-xl bg-stone-100 px-3">
          <input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder="値段" className="w-full min-w-0 bg-transparent text-lg outline-none" />
          <span className="text-sm font-normal text-stone-500">円</span>
        </label>
        <input value={store} onChange={(e) => setStore(e.target.value)} placeholder="お店" maxLength={20} className="field h-12 min-w-0 flex-1 px-3 text-lg" />
      </div>
      {stores.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {stores.map((st) => (
            <button key={st} onClick={() => setStore(st)} className={`h-9 rounded-full border px-3 text-sm ${store === st ? "border-leaf-600 bg-leaf-600 text-white" : "border-gold/50 bg-white text-leaf-700"}`}>
              {st}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => setOpen(false)} className="btn-outline h-11 text-base">やめる</button>
        <button
          onClick={() => {
            onSave(price === "" ? undefined : Number(price), store);
            setOpen(false);
          }}
          className="btn-primary border-[3px] border-gold-light h-11 text-base"
        >
          保存
        </button>
      </div>
    </div>
  );
}

function Stepper({ value, unit, onChange, label, small }: { value: number; unit?: string; onChange: (v: number) => void; label: string; small?: boolean }) {
  const step = qtyStep(unit);
  const b = small ? "h-9 w-9" : "h-11 w-11";
  return (
    <div className="flex shrink-0 items-center gap-1.5" aria-label={label}>
      <button type="button" onClick={() => onChange(clampQty(value - step, unit))} aria-label="減らす" className={`btn-outline ${b} !px-0`}>
        <Minus className="h-4 w-4" />
      </button>
      <span className={`text-center ${unitOf(unit) === "g" ? "min-w-14" : small ? "w-6" : "w-8"} ${small ? "text-lg" : "text-xl"}`}>{unitOf(unit) === "g" ? `${value}g` : value}</span>
      <button type="button" onClick={() => onChange(clampQty(value + step, unit))} aria-label="増やす" className={`btn-outline ${b} !px-0`}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function ShoppingView() {
  const { data, addShopping, setShoppingQuantity, setShoppingPrice, removeShopping, toggleBought, memberById } = useStore();
  const { banner, toast } = useUi();
  const [text, setText] = useState("");
  const [qty, setQty] = useState(1);
  const [unit, setUnit] = useState<string>("個");
  const [quick, setQuick] = useState<string[]>(DEFAULT_QUICK);
  const [editQuick, setEditQuick] = useState(false);
  const [newQuick, setNewQuick] = useState("");
  useEffect(() => setQuick(loadQuick()), []);
  const saveQuick = (a: string[]) => {
    setQuick(a);
    try {
      localStorage.setItem(QUICK_KEY, JSON.stringify(a));
    } catch {}
  };
  const [openBought, setOpenBought] = useState(true);
  const [moving, setMoving] = useState<{ id: string; name: string; quantity: number; unit?: string } | null>(null);

  // 前に使ったお店（新しい順）を、選ぶボタンとして出す
  const stores = Array.from(new Set(data.shopping.filter((s) => s.store).map((s) => s.store as string))).slice(0, 8);
  const todo = data.shopping.filter((s) => !s.done);
  const bought = data.shopping.filter((s) => s.done && s.boughtAt && isToday(s.boughtAt));

  const add = (name: string) => {
    const same = name.trim() === text.trim();
    const r = addShopping(name, same ? qty : defaultQty(guessUnit(name)), same ? unit : guessUnit(name));
    if (r === "duplicate") toast({ message: `『${name.trim()}』はもうリストにあります` });
    if (r === "added") {
      setText("");
      setQty(1);
      setUnit("個");
      toast({ message: `『${name.trim()}』を買い物リストに追加しました` }, 2000);
    }
  };

  const buy = (id: string) => {
    const it = toggleBought(id);
    if (!it) return;
    if (it.done) {
      const m = memberById(it.boughtBy ?? "");
      banner(`${m?.name ?? ""} が『${it.name}』を買いました（${formatHM(it.boughtAt!)}）`);
    }
  };

  return (
    <div className="pt-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(text);
        }}
        className="flex gap-2"
      >
        <input
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            // ひき肉などは自動でグラムに（まだ数量を触っていないとき）
            if (unit === "個" && qty === 1 && guessUnit(v) === "g") {
              setUnit("g");
              setQty(defaultQty("g"));
            }
          }}
          placeholder="買うものを入力"
          enterKeyHint="done"
          className="field h-14 min-w-0 flex-1 px-4 text-lg"
        />
        <button type="submit" disabled={!text.trim()} className="btn-primary border-[3px] border-gold-light h-14 shrink-0 px-6 text-lg">
          <Plus className="h-5 w-5" /> 追加
        </button>
      </form>
      <div className="mt-2">
        <QtyEditor quantity={qty} unit={unit} onChange={(q, u) => { setQty(q); setUnit(u); }} label="数量" />
      </div>

      <div className="mb-2 mt-4 flex items-center justify-between">
        <p className="text-sm font-normal text-stone-500">{editQuick ? "よく買うものを編集" : "よく買うもの（タップで追加）"}</p>
        <button onClick={() => setEditQuick(!editQuick)} className="flex h-9 items-center gap-1 rounded-full px-3 text-sm text-leaf-600 active:bg-leaf-50">
          {editQuick ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
          {editQuick ? "完了" : "編集"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {quick.map((q) =>
          editQuick ? (
            <span key={q} className="flex h-11 items-center gap-1 rounded-full border border-gold/50 bg-white pl-4 pr-1 text-base text-leaf-600">
              {q}
              <button onClick={() => saveQuick(quick.filter((x) => x !== q))} aria-label={`${q}を外す`} className="grid h-9 w-9 place-items-center rounded-full text-stone-400 active:bg-stone-100">
                <X className="h-4 w-4" />
              </button>
            </span>
          ) : (
            <button
              key={q}
              onClick={() => add(q)}
              className="h-11 rounded-full border border-gold/50 bg-white px-4 text-base text-leaf-600 active:bg-gold/10"
            >
              ＋ {q}
            </button>
          )
        )}
        {quick.length === 0 && !editQuick && <p className="text-sm font-normal text-stone-500">「編集」から、よく買うものを登録できます</p>}
      </div>
      {editQuick && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const n = newQuick.trim();
            if (n && !quick.includes(n)) saveQuick([...quick, n]);
            setNewQuick("");
          }}
          className="mt-3 flex gap-2"
        >
          <input value={newQuick} onChange={(e) => setNewQuick(e.target.value)} placeholder="追加するもの（例：バター）" maxLength={20} className="field h-12 min-w-0 flex-1 px-4 text-base" />
          <button type="submit" disabled={!newQuick.trim()} className="btn-primary border-[3px] border-gold-light h-12 shrink-0 px-5 text-base">
            <Plus className="h-4 w-4" /> 登録
          </button>
        </form>
      )}

      <h2 className="sec-title mb-3 mt-7">買うもの（{todo.length}）</h2>
      {todo.length === 0 ? (
        <p className="surface p-6 text-center text-lg text-stone-500">リストは空っぽです</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {todo.map((s) => {
            const by = memberById(s.addedBy);
            return (
              <li key={s.id} className="surface flex items-center gap-3 p-3">
                <button
                  onClick={() => buy(s.id)}
                  aria-label={`${s.name}を買った`}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] border-2 border-leaf-600 bg-white shadow-[inset_0_0_0_3px_#fff,inset_0_0_0_4px_rgba(184,147,74,.55)] active:bg-leaf-100"
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-xl">{s.name}<span className="ml-2 text-base text-leaf-700">{fmtQty(s.quantity ?? 1, s.unit)}</span></p>
                  <p className="text-sm font-normal text-stone-500">{by ? `${by.name}が追加` : ""}</p>
                </div>
                <Stepper value={s.quantity ?? 1} unit={s.unit} onChange={(v) => setShoppingQuantity(s.id, v, s.unit)} label={`${s.name}の個数`} small />
                <button
                  onClick={() => removeShopping(s.id)}
                  aria-label={`${s.name}を削除`}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-stone-400 active:bg-stone-100"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <section className="surface mt-7 overflow-hidden">
        <button onClick={() => setOpenBought(!openBought)} aria-expanded={openBought} className="flex h-14 w-full items-center justify-between px-4 text-lg">
          本日買ったもの（{bought.length}）
          <ChevronDown className={`h-6 w-6 text-gold-dark transition-transform ${openBought ? "rotate-180" : ""}`} />
        </button>
        {openBought && (
          <div className="border-t border-gold/30">
            {bought.length === 0 ? (
              <p className="p-4 font-normal text-stone-500">まだありません。チェックを付けるとここに移ります。</p>
            ) : (
              <ul className="flex flex-col gap-2 p-3">
                {bought.map((s) => {
                  const by = memberById(s.boughtBy ?? "");
                  return (
                    <li key={s.id} className="rounded-lg bg-leaf-50 p-3">
                      <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleBought(s.id)}
                        aria-label="買ったを取り消す"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-leaf-600 text-gold-light shadow-[inset_0_0_0_1.5px_rgba(227,201,138,.7)]"
                      >
                        <Check className="h-5 w-5" strokeWidth={3} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-lg">{s.name}<span className="ml-2 text-base text-leaf-700">{fmtQty(s.quantity ?? 1, s.unit)}</span></p>
                        <p className="text-sm font-normal text-stone-600">
                          {by && <Avatar value={by.emoji} className="mr-1 inline h-4 w-4 align-text-bottom" />}{by?.name} ・ {formatHM(s.boughtAt!)}
                        </p>
                      </div>
                      {s.movedToFridge ? (
                        <span className="shrink-0 text-sm text-leaf-600">冷蔵庫に入れました</span>
                      ) : (
                        <button
                          onClick={() => setMoving({ id: s.id, name: s.name, quantity: s.quantity ?? 1, unit: s.unit })}
                          className="btn-primary border-[3px] border-gold-light h-12 shrink-0 px-4 text-base"
                        >
                          <Refrigerator className="mr-1 inline h-5 w-5 align-text-bottom" />冷蔵庫へ
                        </button>
                      )}
                      </div>
                      <PriceNote item={s} stores={stores} onSave={(p, st) => setShoppingPrice(s.id, p, st)} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>
      {moving && (() => {
        const g = guessFood(moving.name);
        return (
          <ScanModal
            onClose={() => setMoving(null)}
            initial={{
              shoppingId: moving.id,
              draft: { name: moving.name, category: g.category, storage: g.storage, daysUntilExpiry: g.days, quantity: moving.quantity, unit: moving.unit },
            }}
          />
        );
      })()}
    </div>
  );
}

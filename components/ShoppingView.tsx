"use client";
import { useState } from "react";
import { Check, ChevronDown, Minus, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { Avatar, Refrigerator } from "./Pict";
import ScanModal from "./ScanModal";
import { guessFood } from "@/lib/guess";
import { formatHM, isToday } from "@/lib/dates";

const QUICK = ["牛乳", "卵", "食パン", "もやし", "豆腐", "納豆", "ヨーグルト", "玉ねぎ"];

function Stepper({ value, onChange, label, small }: { value: number; onChange: (v: number) => void; label: string; small?: boolean }) {
  const b = small ? "h-9 w-9" : "h-11 w-11";
  return (
    <div className="flex shrink-0 items-center gap-1.5" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label="減らす" className={`btn-outline ${b} !px-0`}>
        <Minus className="h-4 w-4" />
      </button>
      <span className={`text-center ${small ? "w-6 text-lg" : "w-8 text-xl"}`}>{value}</span>
      <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label="増やす" className={`btn-outline ${b} !px-0`}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function ShoppingView() {
  const { data, addShopping, setShoppingQuantity, removeShopping, toggleBought, memberById } = useStore();
  const { banner, toast } = useUi();
  const [text, setText] = useState("");
  const [qty, setQty] = useState(1);
  const [openBought, setOpenBought] = useState(true);
  const [moving, setMoving] = useState<{ id: string; name: string; quantity: number } | null>(null);

  const todo = data.shopping.filter((s) => !s.done);
  const bought = data.shopping.filter((s) => s.done && s.boughtAt && isToday(s.boughtAt));

  const add = (name: string) => {
    const r = addShopping(name, name.trim() === text.trim() ? qty : 1);
    if (r === "duplicate") toast({ message: `『${name.trim()}』はもうリストにあります` });
    if (r === "added") {
      setText("");
      setQty(1);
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
          onChange={(e) => setText(e.target.value)}
          placeholder="買うものを入力"
          enterKeyHint="done"
          className="field h-14 min-w-0 flex-1 px-4 text-lg"
        />
        <button type="submit" disabled={!text.trim()} className="btn-primary h-14 shrink-0 px-6 text-lg">
          <Plus className="h-5 w-5" /> 追加
        </button>
      </form>
      <div className="mt-2 flex items-center justify-end gap-3 text-stone-700">
        <span className="text-base">個数</span>
        <Stepper value={qty} onChange={setQty} label="追加する個数" />
      </div>

      <p className="mb-2 mt-4 text-sm font-normal text-stone-500">よく買うもの（タップで追加）</p>
      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <button
            key={q}
            onClick={() => add(q)}
            className="h-11 rounded-full border border-gold/50 bg-white px-4 text-base text-leaf-600 active:bg-gold/10"
          >
            ＋ {q}
          </button>
        ))}
      </div>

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
                  className="h-12 w-12 shrink-0 rounded-full border-[3px] border-leaf-600 bg-white active:bg-leaf-100"
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-xl">{s.name}</p>
                  <p className="text-sm font-normal text-stone-500">{by ? `${by.name}が追加` : ""}</p>
                </div>
                <Stepper value={s.quantity ?? 1} onChange={(v) => setShoppingQuantity(s.id, v)} label={`${s.name}の個数`} small />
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
                    <li key={s.id} className="flex items-center gap-3 rounded-lg bg-leaf-50 p-3">
                      <button
                        onClick={() => toggleBought(s.id)}
                        aria-label="買ったを取り消す"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-leaf-600 text-xl text-white"
                      >
                        <Check className="h-5 w-5" strokeWidth={3} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-lg">{s.name}{(s.quantity ?? 1) > 1 && <span className="ml-2 text-base text-leaf-700">×{s.quantity}</span>}</p>
                        <p className="text-sm font-normal text-stone-600">
                          {by && <Avatar value={by.emoji} className="mr-1 inline h-4 w-4 align-text-bottom" />}{by?.name} ・ {formatHM(s.boughtAt!)}
                        </p>
                      </div>
                      {s.movedToFridge ? (
                        <span className="shrink-0 text-sm text-leaf-600">冷蔵庫に入れました</span>
                      ) : (
                        <button
                          onClick={() => setMoving({ id: s.id, name: s.name, quantity: s.quantity ?? 1 })}
                          className="btn-primary h-12 shrink-0 px-4 text-base"
                        >
                          <Refrigerator className="mr-1 inline h-5 w-5 align-text-bottom" />冷蔵庫へ
                        </button>
                      )}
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
              draft: { name: moving.name, category: g.category, storage: g.storage, daysUntilExpiry: g.days, quantity: moving.quantity },
            }}
          />
        );
      })()}
    </div>
  );
}

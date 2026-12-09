"use client";
import { useState } from "react";
import { ChevronDown, History, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { formatHM, isToday } from "@/lib/dates";

const QUICK = ["牛乳", "卵", "食パン", "もやし", "豆腐", "納豆", "ヨーグルト", "玉ねぎ"];

export default function ShoppingView() {
  const { data, addShopping, removeShopping, toggleBought, moveBoughtToFridge, memberById } = useStore();
  const { banner, toast } = useUi();
  const [text, setText] = useState("");
  const [openBought, setOpenBought] = useState(true);
  const [openLog, setOpenLog] = useState(false);

  const todo = data.shopping.filter((s) => !s.done);
  const bought = data.shopping.filter((s) => s.done && s.boughtAt && isToday(s.boughtAt));

  const add = (name: string) => {
    const r = addShopping(name);
    if (r === "duplicate") toast({ message: `『${name.trim()}』はもうリストにあります` });
    if (r === "added") setText("");
  };

  const buy = (id: string) => {
    const it = toggleBought(id);
    if (!it) return;
    if (it.done) {
      const m = memberById(it.boughtBy ?? "");
      banner(`${m?.emoji ?? "🧑"} ${m?.name ?? ""} が『${it.name}』を買いました（${formatHM(it.boughtAt!)}）`);
    }
  };

  return (
    <div>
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
          className="h-14 min-w-0 flex-1 rounded-2xl border-2 border-stone-300 bg-white px-4 text-lg outline-none focus:border-leaf-500"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="flex h-14 shrink-0 items-center gap-1 rounded-2xl bg-leaf-600 px-5 text-lg font-bold text-white disabled:opacity-40"
        >
          <Plus className="h-5 w-5" /> 追加
        </button>
      </form>

      <p className="mb-2 mt-4 text-sm font-bold text-stone-500">よく買うもの（タップで追加）</p>
      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <button
            key={q}
            onClick={() => add(q)}
            className="h-11 rounded-full border-2 border-leaf-500 bg-white px-4 text-base font-bold text-leaf-700 active:bg-leaf-100"
          >
            ＋ {q}
          </button>
        ))}
      </div>

      <h2 className="mb-2 mt-6 text-xl font-extrabold">🛒 買うもの（{todo.length}）</h2>
      {todo.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-lg text-stone-500">リストは空っぽです 🎉</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {todo.map((s) => {
            const by = memberById(s.addedBy);
            return (
              <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
                <button
                  onClick={() => buy(s.id)}
                  aria-label={`${s.name}を買った`}
                  className="h-12 w-12 shrink-0 rounded-xl border-[3px] border-leaf-500 bg-white active:bg-leaf-100"
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-xl font-bold">{s.name}</p>
                  <p className="text-sm text-stone-500">{by ? `${by.emoji} ${by.name}が追加` : ""}</p>
                </div>
                <button
                  onClick={() => removeShopping(s.id)}
                  aria-label={`${s.name}を削除`}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-stone-400 active:bg-stone-100"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Accordion title={`✅ 本日買ったもの（${bought.length}）`} open={openBought} onToggle={() => setOpenBought(!openBought)}>
        {bought.length === 0 ? (
          <p className="p-4 text-stone-500">まだありません。チェックを付けるとここに移ります。</p>
        ) : (
          <ul className="flex flex-col gap-2 p-3">
            {bought.map((s) => {
              const by = memberById(s.boughtBy ?? "");
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-leaf-50 p-3">
                  <button
                    onClick={() => toggleBought(s.id)}
                    aria-label="買ったを取り消す"
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-leaf-600 text-xl text-white"
                  >
                    ✓
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-lg font-bold">{s.name}</p>
                    <p className="text-sm text-stone-600">
                      {by?.emoji} {by?.name} ・ {formatHM(s.boughtAt!)}
                    </p>
                  </div>
                  {s.movedToFridge ? (
                    <span className="shrink-0 text-sm font-bold text-leaf-700">冷蔵庫に入れました</span>
                  ) : (
                    <button
                      onClick={() => {
                        const inv = moveBoughtToFridge(s.id);
                        if (inv) banner(`🧊 『${inv.name}』を${inv.storage}に入れました`);
                      }}
                      className="h-12 shrink-0 rounded-xl bg-leaf-600 px-3 text-base font-bold text-white active:bg-leaf-700"
                    >
                      🧊 冷蔵庫へ
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Accordion>

      <Accordion title="🕒 みんなの購入履歴" open={openLog} onToggle={() => setOpenLog(!openLog)}>
        {data.logs.length === 0 ? (
          <p className="p-4 text-stone-500">まだ履歴はありません。</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {data.logs.slice(0, 30).map((l) => (
              <li key={l.id} className="flex items-center gap-2 px-4 py-3 text-base">
                <History className="h-4 w-4 shrink-0 text-stone-400" />
                <span className="flex-1">
                  {l.memberEmoji} {l.memberName} が『{l.item}』を買いました
                </span>
                <span className="shrink-0 text-sm text-stone-500">
                  {isToday(l.at) ? "" : `${new Date(l.at).getMonth() + 1}/${new Date(l.at).getDate()} `}
                  {formatHM(l.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Accordion>
    </div>
  );
}

function Accordion({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <button onClick={onToggle} aria-expanded={open} className="flex h-14 w-full items-center justify-between px-4 text-lg font-extrabold">
        {title}
        <ChevronDown className={`h-6 w-6 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="border-t border-stone-100">{children}</div>}
    </section>
  );
}

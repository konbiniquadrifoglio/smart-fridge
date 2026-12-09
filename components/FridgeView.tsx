"use client";
import { useMemo, useState } from "react";
import { Check, Snowflake } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { daysLeft, expiryLabel, levelOf } from "@/lib/dates";
import { CATEGORY_EMOJI, type InventoryItem } from "@/lib/types";

const TABS = ["すべて", "冷蔵", "冷凍", "野菜室"] as const;
const STORAGE_STYLE: Record<string, string> = {
  冷蔵: "bg-sky-100 text-sky-800",
  冷凍: "bg-indigo-100 text-indigo-800",
  野菜室: "bg-emerald-100 text-emerald-800",
};

export default function FridgeView() {
  const { data, useUp, moveToFreezer, addShopping } = useStore();
  const { toast, banner } = useUi();
  const [tab, setTab] = useState<(typeof TABS)[number]>("すべて");

  const items = useMemo(
    () =>
      data.inventory
        .filter((i) => tab === "すべて" || i.storage === tab)
        .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn) || a.name.localeCompare(b.name)),
    [data.inventory, tab]
  );
  const urgent = data.inventory.filter((i) => daysLeft(i.expiresOn) <= 1).length;

  const handleUseUp = (it: InventoryItem) => {
    const removed = useUp(it.id);
    if (!removed) return;
    toast({
      message: "買い物リストにも追加しますか？",
      actionLabel: "追加する",
      onAction: () => {
        const r = addShopping(removed.name);
        banner(r === "duplicate" ? `『${removed.name}』はすでにリストにあります` : `🛒 『${removed.name}』を買い物リストに追加しました`);
      },
    });
  };

  return (
    <div>
      <div style={{ top: "calc(68px + env(safe-area-inset-top))" }} className="sticky z-20 -mx-4 bg-cream/95 px-4 pb-3 pt-3 backdrop-blur">
        <div role="tablist" className="grid grid-cols-4 gap-1 rounded-2xl bg-stone-200 p-1">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`h-12 rounded-xl text-base font-bold ${tab === t ? "bg-white text-leaf-700 shadow" : "text-stone-600"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {urgent > 0 && (
        <p className="mb-3 rounded-2xl bg-red-100 px-4 py-3 text-lg font-bold text-red-700">
          ⚠️ 今日・明日までが {urgent} 品あります
        </p>
      )}

      {items.length === 0 ? (
        <div className="mt-12 text-center text-stone-500">
          <p className="text-6xl">🧊</p>
          <p className="mt-4 text-xl font-bold">ここには何も入っていません</p>
          <p className="mt-1 text-base">下の「📷 食材を撮る」で登録できます</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((it) => (
            <FoodCard key={it.id} it={it} onUseUp={() => handleUseUp(it)} onFreeze={() => {
              moveToFreezer(it.id);
              banner(`❄️ 『${it.name}』を冷凍に移しました（期限＋20日）`);
            }} />
          ))}
        </ul>
      )}
    </div>
  );
}

function FoodCard({ it, onUseUp, onFreeze }: { it: InventoryItem; onUseUp: () => void; onFreeze: () => void }) {
  const d = daysLeft(it.expiresOn);
  const level = levelOf(d);
  const box =
    level === "red"
      ? "border-2 border-red-500 bg-red-50"
      : level === "yellow"
      ? "border-2 border-yellow-400 bg-yellow-50"
      : "border border-stone-200 bg-white";
  return (
    <li className={`rounded-3xl p-4 shadow-sm ${box}`}>
      <div className="flex items-start gap-3">
        <span className="text-4xl leading-none">{CATEGORY_EMOJI[it.category]}</span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-xl font-extrabold leading-tight">{it.name}</p>
          <span className={`mt-1 inline-block rounded-full px-3 py-0.5 text-sm font-bold ${STORAGE_STYLE[it.storage]}`}>
            {it.storage}
          </span>
        </div>
        <div className="shrink-0 text-right">
          {level === "red" ? (
            <span className="inline-block rounded-full bg-red-600 px-3 py-1 text-base font-extrabold text-white">
              ⚠️ {expiryLabel(it.expiresOn)}
            </span>
          ) : (
            <span className={`text-lg font-extrabold ${level === "yellow" ? "text-yellow-800" : "text-stone-700"}`}>
              {expiryLabel(it.expiresOn)}
            </span>
          )}
          {d > 3 && <p className="text-sm text-stone-500">あと{d}日</p>}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          onClick={onUseUp}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-leaf-600 text-lg font-bold text-white active:bg-leaf-700"
        >
          <Check className="h-5 w-5" /> 使い切った
        </button>
        {it.storage !== "冷凍" && (
          <button
            onClick={onFreeze}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-indigo-400 bg-white text-lg font-bold text-indigo-700 active:bg-indigo-50"
          >
            <Snowflake className="h-5 w-5" /> 冷凍へ移動
          </button>
        )}
      </div>
    </li>
  );
}

"use client";
import { useMemo, useState } from "react";
import { CalendarDays, Check, Snowflake, TriangleAlert, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { daysLeft, expiryLabel, formatYMD, levelOf } from "@/lib/dates";
import type { InventoryItem } from "@/lib/types";
import { CategoryIcon, Refrigerator } from "./Pict";

const TABS = ["すべて", "冷蔵", "冷凍", "常温"] as const;
const STORAGE_STYLE: Record<string, string> = {
  冷蔵: "bg-sky-100 text-sky-800",
  冷凍: "bg-indigo-100 text-indigo-800",
  常温: "bg-emerald-100 text-emerald-800",
};

export default function FridgeView({ onScan }: { onScan: () => void }) {
  const { data, useUp, moveToFreezer, addShopping, remote, openPicker } = useStore();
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
        banner(r === "duplicate" ? `『${removed.name}』はすでにリストにあります` : `『${removed.name}』を買い物リストに追加しました`);
      },
    });
  };

  return (
    <div>
      {/* ヒーロー: 期限が近いものの要約 */}
      <section className="relative mt-4 overflow-hidden rounded-[20px] bg-gradient-to-br from-[#2b2926] to-[#1c1b19] p-5 text-white shadow-[0_10px_26px_-14px_rgba(0,0,0,.6)]">
        <span className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full border border-gold-light/35" />
        <p className="text-xs tracking-[.14em] text-gold-light">{urgent > 0 ? "EXPIRING SOON" : "ALL GOOD"}</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="text-xl leading-snug">
            {urgent > 0 ? (
              <>
                今日・明日までが{" "}
                <span className="whitespace-nowrap">
                  <span className="text-3xl text-[#ff8f86]">{urgent}</span> 品
                </span>
              </>
            ) : (
              "期限の近いものはありません"
            )}
          </p>
          <button onClick={onScan} className="relative z-10 shrink-0 rounded-full bg-white px-4 py-2.5 text-sm text-[#1c1b19] active:opacity-80">
            食材を足す
          </button>
        </div>
      </section>

      {!remote && process.env.SF_TARGET !== "artifact" && (
        <button onClick={openPicker} className="surface mt-4 flex w-full items-center gap-3 p-3 text-left active:bg-leaf-50">
          <Users className="h-7 w-7 text-leaf-600" />
          <span className="flex-1 text-sm font-normal leading-snug text-stone-600">
            いまはこの端末だけで使っています。家族と共有するには「使う人」→「共有・AIの設定」へ
          </span>
        </button>
      )}

      <div className="mt-4 pb-3">
        <div role="tablist" className="seg grid-cols-4">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="seg-btn">
              {t}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-12 text-center text-stone-500">
          <Refrigerator className="mx-auto h-16 w-16 text-stone-300" strokeWidth={1.4} />
          <p className="mt-4 text-xl">ここには何も入っていません</p>
          <p className="mt-1 text-base">下の「食材を撮る」で登録できます</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((it) => (
            <FoodCard key={it.id} it={it} onUseUp={() => handleUseUp(it)} onFreeze={() => {
              moveToFreezer(it.id);
              banner(`『${it.name}』を冷凍に移しました（期限＋20日）`);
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
      : "border border-gold/30 bg-[#fffdfa]";
  return (
    <li className={`rounded-lg p-4 shadow-[0_8px_22px_-16px_rgba(40,35,20,.35)] ${box}`}>
      <div className="flex items-start gap-3">
        <span className="text-leaf-600"><CategoryIcon category={it.category} className="h-10 w-10" /></span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-xl leading-tight">
            {it.name}
            {(it.quantity ?? 1) > 1 && <span className="ml-2 rounded-full bg-leaf-600/10 px-2 py-0.5 text-base text-leaf-700">×{it.quantity}</span>}
          </p>
          <span className={`mt-1 inline-block rounded-full px-3 py-0.5 text-sm ${STORAGE_STYLE[it.storage]}`}>
            {it.storage}
          </span>
        </div>
        <div className="shrink-0 text-right">
          {level === "red" ? (
            <span className="inline-block rounded-full bg-red-600 px-3 py-1 text-base text-white">
              <TriangleAlert className="mr-1 inline h-5 w-5 align-text-bottom" />{expiryLabel(it.expiresOn)}
            </span>
          ) : (
            <span className={`text-lg ${level === "yellow" ? "text-yellow-800" : "text-stone-700"}`}>
              {expiryLabel(it.expiresOn)}
            </span>
          )}
          {d > 3 && <p className="text-sm text-stone-500">あと{d}日</p>}
        </div>
      </div>
      <p className="mt-3 rounded-md bg-black/[.04] px-3 py-2 text-base text-stone-800"><CalendarDays className="mr-1 inline h-5 w-5 align-text-bottom text-stone-500" />賞味期限　{formatYMD(it.expiresOn)}</p>
      <div className="mt-3 flex gap-2">
        <button
          onClick={onUseUp}
          className="btn-primary h-12 flex-1 text-lg"
        >
          <Check className="h-5 w-5" /> 使い切った
        </button>
        {it.storage !== "冷凍" && (
          <button
            onClick={onFreeze}
            className="btn h-12 flex-1 border-[1.5px] border-indigo-400 bg-white text-lg text-indigo-700 active:bg-indigo-50"
          >
            <Snowflake className="h-5 w-5" /> 冷凍へ移動
          </button>
        )}
      </div>
    </li>
  );
}

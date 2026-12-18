"use client";
import { useMemo, useState } from "react";
import { ArrowRightLeft, CalendarDays, Check, Minus, Plus, Search, Split, TriangleAlert, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { daysLeft, expiryLabel, formatYMD, levelOf } from "@/lib/dates";
import { STORAGES, type InventoryItem, type Storage } from "@/lib/types";
import { matchesQuery } from "@/lib/search";
import { fmtQty, qtyMax, qtyStep } from "@/lib/qty";
import { Refrigerator } from "./Pict";
import { FoodIcon } from "./FoodIcon";

const TABS = [
  { label: "冷蔵庫", storage: "冷蔵" },
  { label: "冷凍庫", storage: "冷凍" },
  { label: "常温", storage: "常温" },
  { label: "すべて", storage: "all" },
] as const;
const STORAGE_STYLE: Record<string, string> = {
  冷蔵: "bg-sky-100 text-sky-800",
  冷凍: "bg-indigo-100 text-indigo-800",
  常温: "bg-emerald-100 text-emerald-800",
};

export default function FridgeView({ onScan }: { onScan: () => void }) {
  const { data, useUp, moveStorage, splitInventory, addStock, addShopping, restoreItem } = useStore();
  const { toast, banner } = useUi();
  const [tab, setTab] = useState<(typeof TABS)[number]["storage"]>("冷蔵");
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  const byDate = (a: InventoryItem, b: InventoryItem) => a.expiresOn.localeCompare(b.expiresOn) || a.name.localeCompare(b.name);
  // 期限が近いもの（3日以内・期限切れ含む）は、どの保存場所のものでも一番上にまとめる
  // 「すべて」タブと検索中は、そのまま期限の近い順に並べる
  const topNear = !query && tab !== "all";
  const near = useMemo(
    () => (topNear ? data.inventory.filter((i) => daysLeft(i.expiresOn) <= 3).sort(byDate) : []),
    [data.inventory, topNear]
  );
  const items = useMemo(
    () =>
      data.inventory
        // 検索中は、冷蔵庫・冷凍庫・常温のすべてから探す
        .filter((i) => (query ? matchesQuery(i.name, query) : tab === "all" || i.storage === tab))
        .filter((i) => !(topNear && daysLeft(i.expiresOn) <= 3))
        .sort(byDate),
    [data.inventory, tab, query, topNear]
  );
  const urgent = data.inventory.filter((i) => daysLeft(i.expiresOn) <= 1).length;

  const handleUseUp = (it: InventoryItem, n?: number) => {
    const before = { ...it };
    const removed = useUp(it.id, n);
    if (!removed) return;
    toast({
      message: "消費しました",
      undoLabel: "取り消し",
      onUndo: () => {
        restoreItem(before);
        banner(`『${before.name}』を元に戻しました`);
      },
      actionLabel: "買い物にも追加",
      onAction: () => {
        const r = addShopping(removed.name, removed.quantity ?? 1, removed.unit);
        banner(r === "duplicate" ? `『${removed.name}』はすでにリストにあります` : `『${removed.name}』を買い物リストに追加しました`);
      },
    }, 7000);
  };

  const renderCard = (it: InventoryItem) => (
    <FoodCard key={it.id} it={it} onAdd={(n) => {
              addStock(it.id, n);
              banner(`『${it.name}』を${isGName(it) ? `${n}g` : `${n}個`}買い足しました`);
            }} onSplit={(n, to) => {
              splitInventory(it.id, n, to);
              banner(`『${it.name}』${isGName(it) ? `${n}g` : `${n}個`}を${LABEL[to]}に分けました`);
            }} onUseUp={(n) => handleUseUp(it, n)} onMove={(to) => {
              moveStorage(it.id, to);
              banner(`『${it.name}』を${LABEL[to]}に移しました${to === "冷凍" ? "（期限＋20日）" : ""}`);
            }} />
  );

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

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          enterKeyHint="search"
          placeholder="食材を探す"
          className="field h-14 w-full pl-12 pr-12 text-lg"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="検索をクリア" className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-stone-400 active:bg-stone-100">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {!query && (
        <div className="mt-3 pb-3">
          <div role="tablist" className="seg grid-cols-4">
            {TABS.map((t) => (
              <button key={t.storage} role="tab" aria-selected={tab === t.storage} onClick={() => setTab(t.storage)} className="seg-btn">
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {query && <p className="mb-3 mt-3 text-sm font-normal text-stone-500">「{q.trim()}」の検索結果（{items.length}件）</p>}

      {near.length > 0 && (
        <section className="mb-4">
          <h2 className="sec-title mb-3 mt-1 flex items-center gap-2 text-base text-red-700">
            <TriangleAlert className="h-5 w-5" /> 期限が近いもの（{near.length}）
          </h2>
          <ul className="flex flex-col gap-3">{near.map(renderCard)}</ul>
        </section>
      )}

      {items.length === 0 ? (
        near.length > 0 ? null : (
          <div className="mt-12 text-center text-stone-500">
            <Refrigerator className="mx-auto h-16 w-16 text-stone-300" strokeWidth={1.4} />
            <p className="mt-4 text-xl">{query ? "見つかりませんでした" : "ここには何も入っていません"}</p>
            {!query && <p className="mt-1 text-base">下の「撮影」で登録できます</p>}
          </div>
        )
      ) : (
        <>
          {near.length > 0 && <h2 className="sec-title mb-3 mt-1 text-base">その他</h2>}
          <ul className="flex flex-col gap-3">{items.map(renderCard)}</ul>
        </>
      )}
    </div>
  );
}

const isGName = (it: InventoryItem) => it.unit === "g";
const LABEL: Record<Storage, string> = { 冷蔵: "冷蔵庫", 冷凍: "冷凍庫", 常温: "常温" };

function FoodCard({ it, onUseUp, onMove, onSplit, onAdd }: { it: InventoryItem; onAdd: (n: number) => void; onUseUp: (n?: number) => void; onMove: (to: Storage) => void; onSplit: (n: number, to: Storage) => void }) {
  const [splitting, setSplitting] = useState(false);
  const [n, setN] = useState(1);
  const [moving, setMoving] = useState(false);
  const [using, setUsing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [a, setA] = useState(1);
  const [u, setU] = useState(1);
  const qty = it.quantity ?? 1;
  const maxAdd = qtyMax(it.unit) - qty;
  const step = qtyStep(it.unit);
  const isG = it.unit === "g";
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
        <span className="text-leaf-600"><FoodIcon name={it.name} category={it.category} className="h-10 w-10" /></span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-xl leading-tight">
            {it.name}
            <span className="ml-2 rounded-full bg-leaf-600/10 px-2 py-0.5 text-base text-leaf-700">{fmtQty(it.quantity ?? 1, it.unit)}</span>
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
      <button onClick={() => onUseUp()} className="btn-primary border-[3px] border-gold-light mt-3 h-12 w-full text-lg">
        <Check className="h-5 w-5" /> 消費
      </button>

      {/* 追加 */}
      {!adding ? (
        <button
          onClick={() => { setA(isG ? 100 : 1); setAdding(true); setUsing(false); setSplitting(false); setMoving(false); }}
          disabled={maxAdd < 1}
          className="btn-primary border-[3px] border-gold-light mt-2 h-12 w-full text-lg"
        >
          <Plus className="h-5 w-5" /> 追加
        </button>
      ) : (
        <div className="mt-2 rounded-lg border border-gold/40 bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-base">買い足す量（今{isG ? `${qty}g` : `${qty}個`}）</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setA(Math.max(step, a - step))} aria-label="減らす" className="btn-outline h-10 w-10 !px-0"><Minus className="h-4 w-4" /></button>
              <span className="min-w-9 text-center text-xl">{isG ? `${a}g` : a}</span>
              <button onClick={() => setA(Math.min(maxAdd, a + step))} aria-label="増やす" className="btn-outline h-10 w-10 !px-0"><Plus className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="mt-2 flex gap-2">
            {(isG ? [100, 500] : [5, 10]).map((v) => (
              <button key={v} onClick={() => setA(Math.min(maxAdd, a + v))} className="btn-outline h-10 flex-1 text-base">+{isG ? `${v}g` : v}</button>
            ))}
          </div>
          <button onClick={() => { onAdd(a); setAdding(false); }} className="btn-primary mt-2 h-11 w-full text-base">
            {isG ? `${a}g` : `${a}個`}買い足す（合計{isG ? `${qty + a}g` : `${qty + a}個`}）
          </button>
          <button onClick={() => setAdding(false)} className="mt-2 h-9 w-full text-sm text-stone-500">やめる</button>
        </div>
      )}

      {/* 削減 */}
      {qty > step && (!using ? (
        <button
          onClick={() => { setU(step); setUsing(true); setSplitting(false); setAdding(false); setMoving(false); }}
          className="btn-primary border-[3px] border-gold-light mt-2 h-12 w-full text-lg"
        >
          <Minus className="h-5 w-5" /> 削減
        </button>
      ) : (
        <div className="mt-2 rounded-lg border border-gold/40 bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-base">使った量（全{isG ? `${qty}g` : `${qty}個`}）</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setU(Math.max(step, u - step))} aria-label="減らす" className="btn-outline h-10 w-10 !px-0"><Minus className="h-4 w-4" /></button>
              <span className="min-w-7 text-center text-xl">{isG ? `${u}g` : u}</span>
              <button onClick={() => setU(Math.min(qty - step, u + step))} aria-label="増やす" className="btn-outline h-10 w-10 !px-0"><Plus className="h-4 w-4" /></button>
            </div>
          </div>
          <button onClick={() => { onUseUp(u); setUsing(false); }} className="btn-primary mt-2 h-11 w-full text-base">
            {isG ? `${u}g` : `${u}個`}使った（残り{isG ? `${qty - u}g` : `${qty - u}個`}）
          </button>
          <button onClick={() => setUsing(false)} className="mt-2 h-9 w-full text-sm text-stone-500">やめる</button>
        </div>
      ))}

      {/* 一部移動 | 全量移動（横並び） */}
      <div className="mt-2 flex gap-2">
        {qty > step && (
          <button
            onClick={() => { setN(step); setSplitting(!splitting); setUsing(false); setAdding(false); setMoving(false); }}
            aria-expanded={splitting}
            className="btn-primary border-[3px] border-gold-light h-12 flex-1 text-lg"
          >
            <Split className="h-5 w-5" /> 一部移動
          </button>
        )}
        <button
          onClick={() => { setMoving(!moving); setAdding(false); setUsing(false); setSplitting(false); }}
          aria-expanded={moving}
          className="btn-primary border-[3px] border-gold-light h-12 flex-1 text-lg"
        >
          <ArrowRightLeft className="h-5 w-5" /> 全量移動
        </button>
      </div>

      {splitting && qty > step && (
        <div className="mt-2 rounded-lg border border-gold/40 bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-base">分ける量（全{isG ? `${qty}g` : `${qty}個`}）</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setN(Math.max(step, n - step))} aria-label="減らす" className="btn-outline h-10 w-10 !px-0"><Minus className="h-4 w-4" /></button>
              <span className="min-w-7 text-center text-xl">{isG ? `${n}g` : n}</span>
              <button onClick={() => setN(Math.min(qty - step, n + step))} aria-label="増やす" className="btn-outline h-10 w-10 !px-0"><Plus className="h-4 w-4" /></button>
            </div>
          </div>
          <p className="mt-2 text-sm font-normal text-stone-500">{isG ? `${n}g` : `${n}個`}を、どこへ分けますか？</p>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {STORAGES.filter((s) => s !== it.storage).map((s) => (
              <button key={s} onClick={() => { onSplit(n, s); setSplitting(false); }} className="btn-primary h-11 text-base">
                {LABEL[s]}へ
              </button>
            ))}
          </div>
          <button onClick={() => setSplitting(false)} className="mt-2 h-9 w-full text-sm text-stone-500">やめる</button>
        </div>
      )}

      {moving && (
        <div className="mt-2 rounded-lg border border-gold/40 bg-white p-3">
          <p className="text-base">どこへ移しますか？</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {STORAGES.filter((s) => s !== it.storage).map((s) => (
              <button key={s} onClick={() => { onMove(s); setMoving(false); }} className="btn-primary h-11 text-base">
                {LABEL[s]}へ
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs font-normal text-stone-500">冷凍庫へ移すと、賞味期限が20日延びます。</p>
          <button onClick={() => setMoving(false)} className="mt-1 h-9 w-full text-sm text-stone-500">やめる</button>
        </div>
      )}
    </li>
  );
}

"use client";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { formatHM } from "@/lib/dates";
import FridgeView from "./FridgeView";
import ShoppingView from "./ShoppingView";
import ScanModal from "./ScanModal";
import UserPicker from "./UserPicker";

export default function AppShell() {
  const { ready, syncError, currentUser, pickerOpen, openPicker, data, onRemoteLog } = useStore();
  const { banner } = useUi();
  const [tab, setTab] = useState<"fridge" | "shop">("fridge");
  const [scanOpen, setScanOpen] = useState(false);

  // PWA: Service Worker 登録
  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext && process.env.NODE_ENV === "production") {
      try {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      } catch {}
    }
  }, []);

  // 他の端末（他タブ）で誰かが買ったら即バナー
  useEffect(() => {
    onRemoteLog((l) => {
      if (l.type === "bought") banner(`${l.memberEmoji} ${l.memberName} が『${l.item}』を買いました（${formatHM(l.at)}）`);
    });
  }, [onRemoteLog, banner]);

  if (!ready) return <div className="grid min-h-dvh place-items-center text-5xl">🧊</div>;

  const todoCount = data.shopping.filter((s) => !s.done).length;
  const firstTime = !currentUser;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <header
        className="sticky top-0 z-30 flex h-[68px] items-center justify-between bg-cream/95 px-4 pt-safe backdrop-blur"
        style={{ boxSizing: "content-box" }}
      >
        <h1 className="text-2xl font-extrabold text-leaf-700">
          {tab === "fridge" ? "🧊 冷蔵庫の中身" : "🛒 買い物リスト"}
        </h1>
        {currentUser && (
          <button
            onClick={openPicker}
            aria-label="使う人を切り替える"
            className="flex h-12 items-center gap-1 rounded-full border-2 border-leaf-500 bg-leaf-50 pl-3 pr-2 text-lg font-bold text-leaf-700"
          >
            {currentUser.emoji} {currentUser.name}
            <ChevronDown className="h-5 w-5" />
          </button>
        )}
      </header>

      {syncError && (
        <p className="mx-4 mb-2 rounded-2xl bg-red-100 px-4 py-3 text-base font-bold text-red-700">
          ⚠️ 家族との同期に失敗しました。通信とSupabase設定を確認してください。
          <span className="mt-1 block break-all text-xs font-normal">{syncError}</span>
        </p>
      )}
      <main className="px-4 pb-40">{tab === "fridge" ? <FridgeView /> : <ShoppingView />}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white pb-safe">
        <div className="mx-auto grid max-w-md grid-cols-3 items-end">
          <TabButton active={tab === "fridge"} onClick={() => setTab("fridge")} emoji="🧊" label="冷蔵庫" />
          <div className="flex justify-center">
            <button
              onClick={() => setScanOpen(true)}
              className="-mt-7 mb-1 flex h-[88px] w-[88px] flex-col items-center justify-center rounded-full border-4 border-white bg-leaf-600 text-white shadow-xl active:bg-leaf-700"
            >
              <span className="text-3xl leading-none">📷</span>
              <span className="mt-1 text-xs font-extrabold">食材を撮る</span>
            </button>
          </div>
          <TabButton active={tab === "shop"} onClick={() => setTab("shop")} emoji="🛒" label="買い物" badge={todoCount} />
        </div>
      </nav>

      {scanOpen && <ScanModal onClose={() => setScanOpen(false)} />}
      {(firstTime || pickerOpen) && <UserPicker firstTime={firstTime} />}
    </div>
  );
}

function TabButton({ active, onClick, emoji, label, badge }: { active: boolean; onClick: () => void; emoji: string; label: string; badge?: number }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`relative flex h-20 flex-col items-center justify-center gap-0.5 ${active ? "text-leaf-700" : "text-stone-500"}`}
    >
      {active && <span className="absolute inset-x-6 top-0 h-1 rounded-b bg-leaf-600" />}
      <span className="relative text-3xl leading-none">
        {emoji}
        {!!badge && (
          <span className="absolute -right-4 -top-2 grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1 text-sm font-extrabold text-white">
            {badge}
          </span>
        )}
      </span>
      <span className="text-base font-extrabold">{label}</span>
    </button>
  );
}

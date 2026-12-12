"use client";
import { useEffect, useState } from "react";
import { Bell, ChevronDown, TriangleAlert } from "lucide-react";
import { Avatar, Camera, Refrigerator, ShoppingCart } from "./Pict";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { logMessage } from "@/lib/activity";
import FridgeView from "./FridgeView";
import ShoppingView from "./ShoppingView";
import ScanModal from "./ScanModal";
import UserPicker from "./UserPicker";
import ActivitySheet from "./ActivitySheet";

const SEEN_KEY = "sf:seenAt";

export default function AppShell() {
  const { ready, syncError, currentUser, pickerOpen, openPicker, data, onRemoteLog } = useStore();
  const { banner } = useUi();
  const [tab, setTab] = useState<"fridge" | "shop">("fridge");
  const [scanOpen, setScanOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<string>("");

  // 「みんなの動き」を最後に見た時刻（初回は今。過去分で未読バッジが山積みにならないように）
  useEffect(() => {
    let v: string | null = null;
    try {
      v = localStorage.getItem(SEEN_KEY);
      if (!v) localStorage.setItem(SEEN_KEY, (v = new Date().toISOString()));
    } catch {}
    setSeenAt(v ?? new Date().toISOString());
  }, []);
  const markSeen = () => {
    const now = new Date().toISOString();
    setSeenAt(now);
    try {
      localStorage.setItem(SEEN_KEY, now);
    } catch {}
  };

  // PWA: Service Worker 登録
  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext && process.env.NODE_ENV === "production") {
      try {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      } catch {}
    }
  }, []);

  // 他の家族が何か操作したら、すぐ上部にバナーで知らせる
  useEffect(() => {
    onRemoteLog((l) => banner(logMessage(l)));
  }, [onRemoteLog, banner]);

  if (!ready) return <div className="grid min-h-dvh place-items-center text-leaf-600"><Refrigerator className="h-16 w-16" strokeWidth={1.6} /></div>;

  const todoCount = data.shopping.filter((s) => !s.done).length;
  const unread = data.logs.filter((l) => l.at > seenAt && l.memberId !== currentUser?.id).length;
  const firstTime = !currentUser;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-gradient-to-br from-[#2a5247] via-leaf-600 to-leaf-700 px-4 pb-4 pt-safe shadow-[0_1px_0_#B8934A,0_6px_18px_-10px_rgba(22,44,39,.6)]">
        <h1 className="min-w-0 shrink-0 whitespace-nowrap pt-4 text-[21px] tracking-wide text-white">{tab === "fridge" ? "冷蔵庫の中身" : "買い物リスト"}</h1>
        <div className="flex min-w-0 items-center gap-2 pt-4">
          <button
            onClick={() => {
              setLogOpen(true);
              markSeen();
            }}
            aria-label="みんなの動き"
            className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold-light/50 bg-gold-light/15 text-gold-light"
          >
            <Bell className="h-6 w-6" />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1 text-sm text-white ring-2 ring-leaf-600">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>
          {currentUser && (
            <button
              onClick={openPicker}
              aria-label="使う人を切り替える"
              className="flex h-11 min-w-0 max-w-[9.5rem] items-center gap-1 whitespace-nowrap rounded-full border border-gold-light/50 bg-gold-light/15 pl-2.5 pr-1.5 text-base text-gold-light"
            >
              <Avatar value={currentUser.emoji} className="h-6 w-6 shrink-0" /> <span className="min-w-0 truncate">{currentUser.name}</span>
              <ChevronDown className="h-4 w-4 shrink-0" />
            </button>
          )}
        </div>
      </header>

      {syncError && (
        <p className="mx-4 mt-3 rounded-lg bg-red-100 px-4 py-3 text-base text-red-700">
          <TriangleAlert className="mr-1 inline h-5 w-5 align-text-bottom" /> 家族との同期に失敗しました。通信と接続設定を確認してください。
          <span className="mt-1 block break-all text-xs font-normal">{syncError}</span>
        </p>
      )}
      <main className="px-4 pb-36">{tab === "fridge" ? <FridgeView onScan={() => setScanOpen(true)} /> : <ShoppingView />}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-safe">
        <div className="mx-auto mb-1.5 grid max-w-md grid-cols-3 items-end rounded-[28px] border border-white/70 bg-white/85 px-1 py-0.5 shadow-[0_10px_30px_-8px_rgba(30,25,10,.28),0_0_0_.5px_rgba(184,147,74,.45)] backdrop-blur-xl">
          <TabButton active={tab === "fridge"} onClick={() => setTab("fridge")} icon={<Refrigerator className="h-6 w-6" strokeWidth={1.7} />} label="冷蔵庫" />
          <div className="flex justify-center">
            <button
              onClick={() => setScanOpen(true)}
              className="-mt-5 mb-0.5 flex h-[64px] w-[64px] flex-col items-center justify-center rounded-full border-[3px] border-gold-light bg-leaf-600 text-white shadow-[0_6px_16px_rgba(31,61,54,.4)] active:bg-leaf-700"
            >
              <Camera className="h-7 w-7" strokeWidth={1.7} />
              <span className="text-[11px] leading-tight tracking-wide">撮影</span>
            </button>
          </div>
          <TabButton active={tab === "shop"} onClick={() => setTab("shop")} icon={<ShoppingCart className="h-6 w-6" strokeWidth={1.7} />} label="買い物" badge={todoCount} />
        </div>
      </nav>

      {scanOpen && <ScanModal onClose={() => setScanOpen(false)} />}
      {logOpen && <ActivitySheet onClose={() => setLogOpen(false)} />}
      {(firstTime || pickerOpen) && <UserPicker firstTime={firstTime} />}
    </div>
  );
}

function TabButton({ active, onClick, icon, label, badge }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; badge?: number }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`relative flex h-[54px] flex-col items-center justify-center rounded-[24px] ${active ? "bg-leaf-600/10 text-leaf-600" : "text-stone-500"}`}
    >
      <span className="relative leading-none">
        {icon}
        {!!badge && (
          <span className="absolute -right-3.5 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs text-white ring-2 ring-white">
            {badge}
          </span>
        )}
      </span>
      <span className="text-xs tracking-wide">{label}</span>
    </button>
  );
}

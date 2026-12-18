"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { Bell, X } from "lucide-react";
import { uid } from "@/lib/id";

interface Banner { id: string; text: string }
interface Toast { id: string; message: string; actionLabel?: string; onAction?: () => void; undoLabel?: string; onUndo?: () => void }
interface Ui {
  banner: (text: string) => void;
  toast: (t: Omit<Toast, "id">, ms?: number) => void;
}
const Ctx = createContext<Ui>({ banner: () => {}, toast: () => {} });
export const useUi = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const banner = useCallback((text: string) => {
    const id = uid();
    setBanners((b) => [...b, { id, text }].slice(-2));
    setTimeout(() => setBanners((b) => b.filter((x) => x.id !== id)), 6000);
  }, []);
  const toast = useCallback((t: Omit<Toast, "id">, ms = 3000) => {
    const id = uid();
    setToasts([{ ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), ms);
  }, []);

  return (
    <Ctx.Provider value={{ banner, toast }}>
      {children}
      {/* 上部：リアルタイム通知バナー */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] mx-auto flex max-w-md flex-col gap-2 p-3 pt-safe">
        {banners.map((b) => (
          <button
            key={b.id}
            onClick={() => setBanners((x) => x.filter((y) => y.id !== b.id))}
            className="anim-down pointer-events-auto flex items-center gap-3 rounded-xl border border-gold-light/40 bg-leaf-600 px-4 py-2.5 text-left text-base text-white shadow-xl"
          >
            <Bell className="h-6 w-6 shrink-0" />
            <span className="flex-1">{b.text}</span>
            <X className="h-5 w-5 shrink-0 opacity-70" />
          </button>
        ))}
      </div>
      {/* 下部：アクション付きトースト */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] mx-auto flex max-w-md flex-col gap-2 px-3">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="anim-up pointer-events-auto flex items-center gap-3 rounded-xl bg-leaf-700 px-4 py-3 text-white shadow-xl"
          >
            <span className="flex-1 text-base leading-snug">{t.message}</span>
            {t.undoLabel && (
              <button
                onClick={() => {
                  t.onUndo?.();
                  setToasts((x) => x.filter((y) => y.id !== t.id));
                }}
                className="btn h-11 shrink-0 border-2 border-gold-light bg-transparent px-4 text-base text-white active:bg-leaf-600"
              >
                {t.undoLabel}
              </button>
            )}
            {t.actionLabel && (
              <button
                onClick={() => {
                  t.onAction?.();
                  setToasts((x) => x.filter((y) => y.id !== t.id));
                }}
                className="btn h-11 shrink-0 bg-gold-light px-4 text-base text-leaf-700 active:bg-gold"
              >
                {t.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

"use client";
import { X } from "lucide-react";
import { LogIcon } from "./Pict";
import { useStore } from "@/lib/store";
import { logMessage } from "@/lib/activity";
import { formatHM, formatMD, isToday } from "@/lib/dates";

/** 「みんなの動き」: 誰が何をしたかの履歴 */
export default function ActivitySheet({ onClose }: { onClose: () => void }) {
  const { data } = useStore();
  return (
    <div className="fixed inset-0 z-[58] flex items-end bg-black/40" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="anim-up mx-auto flex max-h-[85%] w-full max-w-md flex-col rounded-t-[22px] bg-white pb-safe">
        <div className="mx-auto mt-2 h-1.5 w-11 rounded-full bg-gold/50" />
        <div className="flex items-center justify-between px-5 pt-3">
          <h2 className="text-xl tracking-wide">みんなの動き</h2>
          <button onClick={onClose} aria-label="閉じる" className="grid h-11 w-11 place-items-center rounded-full bg-stone-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mx-5 border-b border-gold/40" />
        {data.logs.length === 0 ? (
          <p className="p-8 text-center text-stone-500">まだ動きはありません。</p>
        ) : (
          <ul className="overflow-y-auto px-5 py-2">
            {data.logs.map((l) => (
              <li key={l.id} className="flex items-start gap-3 border-b border-stone-100 py-3 last:border-0">
                <span className="mt-0.5 text-leaf-600"><LogIcon type={l.type} className="h-6 w-6" /></span>
                <span className="min-w-0 flex-1 break-words text-base leading-snug">{logMessage(l)}</span>
                <span className="shrink-0 pt-1 text-xs font-normal text-stone-500">
                  {isToday(l.at) ? "" : `${formatMD(l.at.slice(0, 10))} `}
                  {formatHM(l.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

"use client";
import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Minus, Plus, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { addDaysFromToday, formatMD } from "@/lib/dates";
import { guessFood } from "@/lib/guess";
import { uid } from "@/lib/id";
import { CATEGORIES, CATEGORY_EMOJI, STORAGES, type DraftFood } from "@/lib/types";

type Step = "pick" | "analyzing" | "confirm";

/** 長辺1280pxのJPEGに縮小（通信量と解析時間を減らす） */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const SAMPLE: Omit<DraftFood, "key">[] = [
  { name: "豚こま切れ肉", category: "肉・魚", storage: "冷蔵", daysUntilExpiry: 3 },
  { name: "キャベツ", category: "野菜・果物", storage: "野菜室", daysUntilExpiry: 5 },
  { name: "牛乳", category: "乳製品・卵", storage: "冷蔵", daysUntilExpiry: 7 },
];

export default function ScanModal({ onClose }: { onClose: () => void }) {
  const { addInventory } = useStore();
  const { banner } = useUi();
  const [step, setStep] = useState<Step>("pick");
  const [previews, setPreviews] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<DraftFood[]>([]);
  const [notice, setNotice] = useState("");
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  const analyze = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setStep("analyzing");
    setNotice("");
    try {
      const images = await Promise.all(Array.from(files).slice(0, 4).map(shrink));
      setPreviews(images);
      const res = await fetch("/api/analyze-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.items) && json.items.length > 0) {
        setDrafts(json.items.map((x: Omit<DraftFood, "key">) => ({ ...x, key: uid() })));
      } else {
        setNotice(
          res.status === 503
            ? "AIキーが未設定のため、サンプルの認識結果を表示しています。"
            : json.items?.length === 0
            ? "食材が見つかりませんでした。手入力で追加できます。"
            : "うまく読み取れませんでした。サンプルを表示しています。"
        );
        setDrafts(json.items?.length === 0 ? [] : SAMPLE.map((x) => ({ ...x, key: uid() })));
      }
    } catch {
      setNotice("通信できませんでした。サンプルの認識結果を表示しています。");
      setDrafts(SAMPLE.map((x) => ({ ...x, key: uid() })));
    }
    setStep("confirm");
  };

  const patch = (key: string, p: Partial<DraftFood>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...p } : d)));

  const addManual = () =>
    setDrafts((ds) => [...ds, { key: uid(), name: "", category: "調味料・その他", storage: "冷蔵", daysUntilExpiry: 7 }]);

  const commit = () => {
    const valid = drafts.filter((d) => d.name.trim());
    addInventory(valid);
    banner(`🧊 ${valid.length}品を冷蔵庫に入れました`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-cream">
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <div className="flex h-[68px] shrink-0 items-center justify-between px-4 pt-safe">
          <h2 className="text-2xl font-extrabold text-leaf-700">📷 食材を登録</h2>
          <button onClick={onClose} aria-label="閉じる" className="grid h-12 w-12 place-items-center rounded-full bg-stone-200">
            <X className="h-6 w-6" />
          </button>
        </div>

        {step === "pick" && (
          <div className="flex flex-1 flex-col gap-4 px-4 pt-4">
            <p className="text-lg text-stone-700">食材をまとめて写してください。いくつ写っていてもOKです。</p>
            <button
              onClick={() => camRef.current?.click()}
              className="flex h-28 items-center justify-center gap-3 rounded-3xl bg-leaf-600 text-2xl font-extrabold text-white shadow-lg active:bg-leaf-700"
            >
              <Camera className="h-9 w-9" /> カメラで撮る
            </button>
            <button
              onClick={() => galRef.current?.click()}
              className="flex h-20 items-center justify-center gap-3 rounded-3xl border-2 border-leaf-600 bg-white text-xl font-bold text-leaf-700"
            >
              <ImagePlus className="h-7 w-7" /> 写真を選ぶ（複数OK）
            </button>
            <button
              onClick={() => {
                setNotice("");
                setDrafts([]);
                setStep("confirm");
                addManualAfter();
              }}
              className="h-14 rounded-2xl text-lg font-bold text-stone-600 underline"
            >
              写真なしで手入力する
            </button>
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => analyze(e.target.files)} />
            <input ref={galRef} type="file" accept="image/*" multiple hidden onChange={(e) => analyze(e.target.files)} />
          </div>
        )}

        {step === "analyzing" && (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
            <div className="flex gap-2">
              {previews.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={p} alt="" className="h-20 w-20 rounded-xl object-cover" />
              ))}
            </div>
            <Loader2 className="h-14 w-14 animate-spin text-leaf-600" />
            <p className="text-xl font-bold">AIが食材を見ています…</p>
          </div>
        )}

        {step === "confirm" && (
          <>
            <div className="flex-1 overflow-y-auto px-4 pb-4">
              <p className="text-lg font-bold">これで合っていますか？</p>
              <p className="text-sm text-stone-600">日数や保存場所は直せます。</p>
              {notice && <p className="mt-2 rounded-xl bg-yellow-100 px-3 py-2 text-sm font-bold text-yellow-900">{notice}</p>}
              <ul className="mt-3 flex flex-col gap-3">
                {drafts.map((d) => (
                  <li key={d.key} className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-3xl">{CATEGORY_EMOJI[d.category]}</span>
                      <input
                        value={d.name}
                        onChange={(e) => {
                          const name = e.target.value;
                          patch(d.key, { name });
                        }}
                        onBlur={() => {
                          // 手入力の名前から、保存場所・日数を自動推定（未編集の項目のみ）
                          if (d.name.trim() && d.daysUntilExpiry === 7 && d.storage === "冷蔵" && d.category === "調味料・その他") {
                            const g = guessFood(d.name);
                            patch(d.key, { category: g.category, storage: g.storage, daysUntilExpiry: g.days });
                          }
                        }}
                        placeholder="食材名"
                        className="h-12 min-w-0 flex-1 rounded-xl border-2 border-stone-200 px-3 text-xl font-extrabold outline-none focus:border-leaf-500"
                      />
                      <button
                        onClick={() => setDrafts((ds) => ds.filter((x) => x.key !== d.key))}
                        aria-label="削除"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-stone-400 active:bg-stone-100"
                      >
                        <X className="h-6 w-6" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
                      {STORAGES.map((s) => (
                        <button
                          key={s}
                          onClick={() => patch(d.key, { storage: s })}
                          className={`h-11 rounded-lg text-base font-bold ${d.storage === s ? "bg-white text-leaf-700 shadow" : "text-stone-500"}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>

                    <select
                      value={d.category}
                      onChange={(e) => patch(d.key, { category: e.target.value as DraftFood["category"] })}
                      className="mt-2 h-11 w-full rounded-xl border-2 border-stone-200 bg-white px-3 text-base"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_EMOJI[c]} {c}
                        </option>
                      ))}
                    </select>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        onClick={() => patch(d.key, { daysUntilExpiry: Math.max(0, d.daysUntilExpiry - 1) })}
                        className="flex h-14 w-24 items-center justify-center gap-1 rounded-2xl border-2 border-stone-300 bg-white text-lg font-bold active:bg-stone-100"
                      >
                        <Minus className="h-5 w-5" /> 1日
                      </button>
                      <div className="flex-1 text-center">
                        <p className="text-xl font-extrabold">あと{d.daysUntilExpiry}日</p>
                        <p className="text-sm text-stone-500">{formatMD(addDaysFromToday(d.daysUntilExpiry))}まで</p>
                      </div>
                      <button
                        onClick={() => patch(d.key, { daysUntilExpiry: Math.min(365, d.daysUntilExpiry + 1) })}
                        className="flex h-14 w-24 items-center justify-center gap-1 rounded-2xl border-2 border-stone-300 bg-white text-lg font-bold active:bg-stone-100"
                      >
                        <Plus className="h-5 w-5" /> 1日
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <button
                onClick={addManual}
                className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-leaf-500 text-lg font-bold text-leaf-700"
              >
                <Plus className="h-5 w-5" /> 食材を手入力で追加
              </button>
            </div>
            <div className="shrink-0 border-t border-stone-200 bg-white p-4 pb-safe">
              <button
                onClick={commit}
                disabled={!drafts.some((d) => d.name.trim())}
                className="h-16 w-full rounded-2xl bg-leaf-600 text-xl font-extrabold text-white shadow-lg active:bg-leaf-700 disabled:opacity-40"
              >
                🧊 まとめて冷蔵庫に入れる（{drafts.filter((d) => d.name.trim()).length}品）
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  // 「写真なしで手入力」: 空の1行を最初から出す
  function addManualAfter() {
    setDrafts([{ key: uid(), name: "", category: "調味料・その他", storage: "冷蔵", daysUntilExpiry: 7 }]);
  }
}

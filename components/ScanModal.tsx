"use client";
import { useRef, useState } from "react";
import { Camera, CalendarDays, ImagePlus, Loader2, Minus, Package, Plus, Split, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useUi } from "./Toasts";
import { addDaysFromToday, daysLeft, formatYMD, todayStr } from "@/lib/dates";
import { analyzeImages } from "@/lib/analyze";
import { guessFood } from "@/lib/guess";
import { uid } from "@/lib/id";
import type { AnalyzeMode } from "@/lib/prompt";
import { CATEGORIES, STORAGES, type DraftFood } from "@/lib/types";
import { CategoryIcon, Refrigerator } from "./Pict";

type Step = "pick" | "pair" | "analyzing" | "confirm";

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
  { name: "キャベツ", category: "野菜・果物", storage: "常温", daysUntilExpiry: 5 },
  { name: "牛乳", category: "乳製品・卵", storage: "冷蔵", daysUntilExpiry: 7 },
];
const blank = (): DraftFood => ({ key: uid(), name: "", category: "調味料・その他", storage: "冷蔵", daysUntilExpiry: 7 });

export default function ScanModal({
  onClose,
  initial,
}: {
  onClose: () => void;
  /** 買い物リストから「冷蔵庫へ」: 最初から編集画面を開く */
  initial?: { draft: Omit<DraftFood, "key">; shoppingId: string };
}) {
  const { addInventory } = useStore();
  const { banner } = useUi();
  const [step, setStep] = useState<Step>(initial ? "confirm" : "pick");
  const [previews, setPreviews] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<DraftFood[]>(() => (initial ? [{ ...initial.draft, key: uid() }] : []));
  const [notice, setNotice] = useState("");
  // 2枚モード: [商品名の写真, 賞味期限の写真]
  const [pair, setPair] = useState<(string | null)[]>([null, null]);
  const slot = useRef(0);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const pairCam = useRef<HTMLInputElement>(null);
  const pairGal = useRef<HTMLInputElement>(null);

  const run = async (images: string[], mode: AnalyzeMode) => {
    setPreviews(images);
    setStep("analyzing");
    setNotice("");
    const r = await analyzeImages(images, mode, todayStr());
    let found: Omit<DraftFood, "key">[] = [];
    if (r.ok && r.items.length > 0) {
      found = r.items.map((x) =>
        x.expiryDate ? { ...x, daysUntilExpiry: Math.min(3650, Math.max(0, daysLeft(x.expiryDate))) } : x
      );
      const missing = mode === "pair" && images.length >= 2 && !found[0].expiryDate;
      if (missing) setNotice("賞味期限が読み取れませんでした。日数を下のボタンで合わせてください。");
    } else if (r.ok) {
      setNotice("食材が見つかりませんでした。手入力で追加できます。");
    } else {
      setNotice(
        r.reason === "unavailable"
          ? "AI認識が使えないため、サンプルの認識結果を表示しています。"
          : `うまく読み取れませんでした。サンプルを表示しています。${r.detail ? `（${r.detail}）` : ""}`
      );
      found = SAMPLE;
    }
    setDrafts((prev) => [...prev, ...found.map((x) => ({ ...x, key: uid() }))]);
    setStep("confirm");
  };

  const readFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setStep("analyzing");
    try {
      const images = await Promise.all(Array.from(files).slice(0, 4).map(shrink));
      await run(images, "multi");
    } catch {
      setNotice("写真を読み込めませんでした。");
      setStep("pick");
    }
  };

  const setPairShot = async (file: File | undefined) => {
    if (!file) return;
    try {
      const img = await shrink(file);
      setPair((p) => p.map((x, i) => (i === slot.current ? img : x)));
    } catch {
      setNotice("写真を読み込めませんでした。");
    }
  };
  const openPair = (i: number, kind: "cam" | "gal") => {
    slot.current = i;
    (kind === "cam" ? pairCam : pairGal).current?.click();
  };

  const patch = (key: string, p: Partial<DraftFood>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...p } : d)));

  const commit = () => {
    const valid = drafts.filter((d) => d.name.trim());
    addInventory(valid, initial?.shoppingId);
    banner(`${valid.length}品を冷蔵庫に入れました`);
    onClose();
  };

  const startManual = () => {
    setNotice("");
    setDrafts((d) => (d.length ? d : [blank()]));
    setStep("confirm");
  };

  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-cream">
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <div className="flex shrink-0 items-center justify-between bg-gradient-to-br from-[#2a5247] via-leaf-600 to-leaf-700 px-4 pb-4 pt-safe shadow-[0_1px_0_#B8934A]">
          <h2 className="pt-4 text-2xl font-semibold tracking-wide text-white">{initial ? "冷蔵庫に入れる" : "食材を登録"}</h2>
          <button
            onClick={onClose}
            aria-label="閉じる"
            className="mt-4 grid h-12 w-12 place-items-center rounded-full border border-gold-light/50 bg-gold-light/15 text-gold-light"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {step === "pick" && (
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-8 pt-5">
            <p className="text-base text-stone-600">撮り方を選んでください。</p>

            <button onClick={() => setStep("pair")} className="surface flex items-center gap-4 p-4 text-left active:bg-leaf-50">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-leaf-600 text-white">
                <Package className="h-8 w-8" />
              </span>
              <span className="flex-1">
                <span className="block text-xl">商品＋賞味期限</span>
                <span className="block text-sm font-normal text-stone-500">名前と日付を2枚で。期限を自動で読み取ります</span>
              </span>
            </button>

            <button onClick={() => camRef.current?.click()} className="surface flex items-center gap-4 p-4 text-left active:bg-leaf-50">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gold text-white">
                <Camera className="h-8 w-8" />
              </span>
              <span className="flex-1">
                <span className="block text-xl">まとめて撮る</span>
                <span className="block text-sm font-normal text-stone-500">複数の食材をいっぺんに写す</span>
              </span>
            </button>

            <button onClick={() => galRef.current?.click()} className="btn-outline h-14 text-lg">
              <ImagePlus className="h-5 w-5" /> 保存した写真から選ぶ
            </button>
            <button onClick={startManual} className="h-12 text-base text-leaf-600 underline">
              写真なしで手入力する
            </button>
            {notice && <p className="rounded-lg bg-yellow-100 px-3 py-2 text-sm text-yellow-900">{notice}</p>}
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => readFiles(e.target.files)} />
            <input ref={galRef} type="file" accept="image/*" multiple hidden onChange={(e) => readFiles(e.target.files)} />
          </div>
        )}

        {step === "pair" && (
          <div className="flex flex-1 flex-col overflow-y-auto">
            <div className="flex-1 px-4 pt-5">
              <button onClick={() => setStep("pick")} className="mb-3 text-base text-leaf-600 underline">
                ← 戻る
              </button>
              <div className="grid gap-4">
                {[
                  { icon: Package, title: "① 商品名がわかる面", hint: "パッケージの表、名前が見えるように", required: true },
                  { icon: CalendarDays, title: "② 賞味期限の表示", hint: "日付の部分を大きく写す（なくてもOK）", required: false },
                ].map((s, i) => (
                  <div key={i} className="surface p-3">
                    <p className="flex items-center gap-2 text-lg">
                      <s.icon className="h-5 w-5 text-gold-dark" /> {s.title}
                      {!s.required && <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs">任意</span>}
                    </p>
                    <p className="text-sm font-normal text-stone-500">{s.hint}</p>
                    {pair[i] ? (
                      <div className="relative mt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={pair[i]!} alt="" className="h-40 w-full rounded-lg object-cover" />
                        <button
                          onClick={() => setPair((p) => p.map((x, j) => (j === i ? null : x)))}
                          aria-label="撮り直す"
                          className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button onClick={() => openPair(i, "cam")} className="btn-primary h-14 text-base">
                          <Camera className="h-5 w-5" /> 撮る
                        </button>
                        <button onClick={() => openPair(i, "gal")} className="btn-outline h-14 text-base">
                          <ImagePlus className="h-5 w-5" /> 選ぶ
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <input ref={pairCam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { setPairShot(e.target.files?.[0]); e.target.value = ""; }} />
              <input ref={pairGal} type="file" accept="image/*" hidden onChange={(e) => { setPairShot(e.target.files?.[0]); e.target.value = ""; }} />
              {notice && <p className="mt-3 rounded-lg bg-yellow-100 px-3 py-2 text-sm text-yellow-900">{notice}</p>}
            </div>
            <div className="shrink-0 border-t border-gold/30 bg-white p-4 pb-safe">
              <button
                onClick={() => run(pair.filter((x): x is string => !!x), "pair").then(() => setPair([null, null]))}
                disabled={!pair[0]}
                className="btn-primary h-16 w-full text-xl"
              >
                AIで読み取る
              </button>
            </div>
          </div>
        )}

        {step === "analyzing" && (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
            <div className="flex gap-2">
              {previews.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={p} alt="" className="h-20 w-20 rounded-lg border border-gold/40 object-cover" />
              ))}
            </div>
            <Loader2 className="h-14 w-14 animate-spin text-leaf-600" />
            <p className="text-xl">AIが読み取っています…</p>
          </div>
        )}

        {step === "confirm" && (
          <>
            <div className="flex-1 overflow-y-auto px-4 pb-4 pt-4">
              <p className="sec-title">これで合っていますか？</p>
              <p className="mt-2 text-sm font-normal text-stone-600">日数や保存場所は直せます。</p>
              {notice && <p className="mt-2 rounded-lg bg-yellow-100 px-3 py-2 text-sm text-yellow-900">{notice}</p>}
              <ul className="mt-3 flex flex-col gap-3">
                {drafts.map((d) => (
                  <li key={d.key} className="surface p-4">
                    <div className="flex items-center gap-2">
                      <span className="text-leaf-600"><CategoryIcon category={d.category} className="h-8 w-8" /></span>
                      <input
                        value={d.name}
                        onChange={(e) => patch(d.key, { name: e.target.value })}
                        onBlur={() => {
                          // 手入力の名前から、保存場所・日数を自動推定（未編集の項目のみ）
                          if (d.name.trim() && d.daysUntilExpiry === 7 && d.storage === "冷蔵" && d.category === "調味料・その他") {
                            const g = guessFood(d.name);
                            patch(d.key, { category: g.category, storage: g.storage, daysUntilExpiry: g.days });
                          }
                        }}
                        placeholder="食材名"
                        className="field h-12 min-w-0 flex-1 px-3 text-xl"
                      />
                      <button
                        onClick={() => setDrafts((ds) => ds.filter((x) => x.key !== d.key))}
                        aria-label="削除"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-stone-400 active:bg-stone-100"
                      >
                        <X className="h-6 w-6" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2">
                      <span className="text-base text-stone-700">個数</span>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => patch(d.key, { quantity: Math.max(1, (d.quantity ?? 1) - 1) })}
                          aria-label="個数を減らす"
                          className="btn-outline h-11 w-11"
                        >
                          <Minus className="h-5 w-5" />
                        </button>
                        <span className="w-8 text-center text-xl">{d.quantity ?? 1}</span>
                        <button
                          onClick={() => patch(d.key, { quantity: Math.min(99, (d.quantity ?? 1) + 1) })}
                          aria-label="個数を増やす"
                          className="btn-outline h-11 w-11"
                        >
                          <Plus className="h-5 w-5" />
                        </button>
                      </div>
                    </div>

                    {(d.quantity ?? 1) >= 2 && (
                      <button
                        onClick={() =>
                          setDrafts((ds) => {
                            const i = ds.findIndex((x) => x.key === d.key);
                            const other = d.storage === "冷蔵" ? "常温" : "冷蔵";
                            const copy: DraftFood = { ...d, key: uid(), quantity: 1, storage: other };
                            const next = ds.map((x) => (x.key === d.key ? { ...x, quantity: (x.quantity ?? 1) - 1 } : x));
                            next.splice(i + 1, 0, copy);
                            return next;
                          })
                        }
                        className="btn-outline mt-3 h-11 w-full text-base"
                      >
                        <Split className="h-5 w-5" /> 1個を別の場所に分ける
                      </button>
                    )}

                    <div className="seg mt-3 grid-cols-3">
                      {STORAGES.map((s) => (
                        <button key={s} aria-selected={d.storage === s} onClick={() => patch(d.key, { storage: s })} className="seg-btn h-11">
                          {s}
                        </button>
                      ))}
                    </div>

                    <select
                      value={d.category}
                      onChange={(e) => patch(d.key, { category: e.target.value as DraftFood["category"] })}
                      className="field mt-2 h-11 w-full px-3 text-base"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        onClick={() => patch(d.key, { daysUntilExpiry: Math.max(0, d.daysUntilExpiry - 1), expiryDate: undefined })}
                        className="btn-outline h-14 w-24 text-lg"
                      >
                        <Minus className="h-5 w-5" /> 1日
                      </button>
                      <div className="flex-1 text-center">
                        <p className="text-xl">あと{d.daysUntilExpiry}日</p>
                        <p className="text-sm font-normal text-stone-500">{formatYMD(addDaysFromToday(d.daysUntilExpiry))}まで</p>
                        {d.expiryDate && (
                          <span className="mt-0.5 inline-block rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold-dark">
                            <CalendarDays className="mr-0.5 inline h-3.5 w-3.5 align-text-bottom" />ラベルから読み取り
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => patch(d.key, { daysUntilExpiry: Math.min(3650, d.daysUntilExpiry + 1), expiryDate: undefined })}
                        className="btn-outline h-14 w-24 text-lg"
                      >
                        <Plus className="h-5 w-5" /> 1日
                      </button>
                    </div>
                    <label className="mt-3 block text-sm font-normal text-stone-600">
                      賞味期限（年・月・日）を直接直す
                      <input
                        type="date"
                        value={addDaysFromToday(d.daysUntilExpiry)}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v) patch(d.key, { daysUntilExpiry: Math.min(3650, Math.max(0, daysLeft(v))), expiryDate: v });
                        }}
                        className="field mt-1 h-12 w-full px-3 text-lg"
                      />
                    </label>
                  </li>
                ))}
              </ul>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => { setNotice(""); setStep("pair"); }} className="btn-outline h-14 text-base">
                  <Camera className="h-5 w-5" /> 写真で追加
                </button>
                <button onClick={() => setDrafts((ds) => [...ds, blank()])} className="btn-outline h-14 text-base">
                  <Plus className="h-5 w-5" /> 手入力で追加
                </button>
              </div>
            </div>
            <div className="shrink-0 border-t border-gold/30 bg-white p-4 pb-safe">
              <button onClick={commit} disabled={!drafts.some((d) => d.name.trim())} className="btn-primary h-16 w-full text-xl">
                <Refrigerator className="mr-2 inline h-6 w-6 align-text-bottom" />まとめて冷蔵庫に入れる（{drafts.filter((d) => d.name.trim()).length}品）
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

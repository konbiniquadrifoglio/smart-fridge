"use client";
import { Minus, Plus } from "lucide-react";
import { clampQty, defaultQty, qtyStep, unitOf, type Unit } from "@/lib/qty";

/** 個数/グラムの入力。単位を切り替えられる（グラムは100gずつ、数字を直接入力もできる） */
export default function QtyEditor({
  quantity,
  unit,
  onChange,
  label = "数量",
}: {
  quantity: number;
  unit?: string;
  onChange: (q: number, u: Unit) => void;
  label?: string;
}) {
  const u = unitOf(unit);
  const step = qtyStep(u);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="text-base text-stone-700">{label}</span>
        <div className="seg grid-cols-2 !p-0.5">
          {(["個", "g"] as const).map((x) => (
            <button
              key={x}
              type="button"
              aria-selected={u === x}
              onClick={() => x !== u && onChange(defaultQty(x), x)}
              className="seg-btn h-9 min-w-12 px-3 text-sm"
            >
              {x === "g" ? "グラム" : "個"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onChange(clampQty(quantity - step, u), u)} aria-label="数量を減らす" className="btn-outline h-11 w-11 !px-0">
          <Minus className="h-5 w-5" />
        </button>
        {u === "g" ? (
          <label className="flex w-24 items-center justify-center gap-0.5 rounded-xl bg-white px-1 ring-1 ring-stone-200">
            <input
              value={quantity}
              inputMode="numeric"
              onChange={(e) => {
                const n = Number(e.target.value.replace(/[^0-9]/g, ""));
                onChange(n ? clampQty(n, u) : 1, u);
              }}
              className="h-11 w-14 bg-transparent text-right text-xl outline-none"
              aria-label="グラム数"
            />
            <span className="text-base font-normal text-stone-500">g</span>
          </label>
        ) : (
          <span className="w-8 text-center text-xl">{quantity}</span>
        )}
        <button type="button" onClick={() => onChange(clampQty(quantity + step, u), u)} aria-label="数量を増やす" className="btn-outline h-11 w-11 !px-0">
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

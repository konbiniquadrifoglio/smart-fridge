import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Dispatch, DispatchInput, Status } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const STATUS_STYLE: Record<Status, { badge: string; dot: string; bar: string }> = {
  未手配: { badge: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500", bar: "bg-red-500" },
  調整中: { badge: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500", bar: "bg-amber-500" },
  手配済: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500", bar: "bg-emerald-500" },
};

export function emptyDispatch(): DispatchInput {
  return {
    status: "未手配",
    site_name: "",
    address: "",
    work_date: null,
    client_name: "",
    source: "手動",
    parking_status: "要確認",
    parking_note: "",
    materials: [],
    notes: "",
    summary: "",
    assigned_worker_ids: [],
  };
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** 手配が必要な案件で、作業日まで3日以内（または過ぎている）か */
export function isUrgent(d: Pick<Dispatch, "status" | "work_date">, now = new Date()): boolean {
  if (d.status === "手配済" || !d.work_date) return false;
  const diff = new Date(d.work_date).getTime() - now.getTime();
  return diff < 3 * 24 * 3600 * 1000;
}

export function materialProgress(d: Pick<Dispatch, "materials">) {
  const total = d.materials.length;
  const done = d.materials.filter((m) => m.checked).length;
  return { total, done };
}

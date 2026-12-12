import { formatHM } from "./dates";
import type { ActivityLog } from "./types";

/** 通知・履歴に出す文章 例: 母親 が『牛乳』を買い物リストに追加しました */
export function logMessage(l: ActivityLog): string {
  const who = l.memberName;
  switch (l.type) {
    case "shop_added":
      return `${who} が『${l.item}』を買い物リストに追加しました`;
    case "bought":
      return `${who} が『${l.item}』を買いました（${formatHM(l.at)}）`;
    case "used_up":
      return /（[\d,]+(個|g)）$/.test(l.item) ? `${who} が『${l.item}』を使いました` : `${who} が『${l.item}』を使い切りました`;
    case "frozen":
      return `${who} が『${l.item}』を冷凍に移しました`;
    default:
      return `${who} が『${l.item}』を冷蔵庫に入れました`;
  }
}

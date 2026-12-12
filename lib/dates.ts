export function pad(n: number) {
  return String(n).padStart(2, "0");
}
export function toDateStr(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function todayStr() {
  return toDateStr(new Date());
}
function parse(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(dateStr: string, days: number) {
  const d = parse(dateStr);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}
export function addDaysFromToday(days: number) {
  return addDays(todayStr(), days);
}
/** 今日を0として、期限までの残り日数（過ぎていれば負） */
export function daysLeft(expiresOn: string) {
  const ms = parse(expiresOn).getTime() - parse(todayStr()).getTime();
  return Math.round(ms / 86400000);
}
export function formatMD(dateStr: string) {
  const d = parse(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
/** 2026年12月20日 */
export function formatYMD(dateStr: string) {
  const d = parse(dateStr);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}
export function formatHM(iso: string) {
  const d = new Date(iso);
  return `${d.getHours()}:${pad(d.getMinutes())}`;
}
export function isToday(iso: string) {
  return toDateStr(new Date(iso)) === todayStr();
}

export type Level = "red" | "yellow" | "normal";
/** 赤: 期限切れ〜残り1日 / 黄: 2〜3日 / 通常: 4日以上 */
export function levelOf(days: number): Level {
  if (days <= 1) return "red";
  if (days <= 3) return "yellow";
  return "normal";
}
export function expiryLabel(expiresOn: string) {
  const d = daysLeft(expiresOn);
  if (d < 0) return `期限切れ（${-d}日前）`;
  if (d === 0) return "今日まで";
  if (d <= 3) return `あと${d}日`;
  return `${formatMD(expiresOn)}まで`;
}

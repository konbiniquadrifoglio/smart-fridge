const TZ = "Asia/Tokyo";

export function hhmm(v: string | number | Date): string {
  return new Intl.DateTimeFormat("ja-JP", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ }).format(new Date(v));
}
export function jstDate(v: string | number | Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date(v)); // YYYY-MM-DD
}
export function dayRange(v: Date): { min: string; max: string } {
  const d = jstDate(v);
  return { min: `${d}T00:00:00+09:00`, max: `${d}T23:59:59+09:00` };
}
export function addMin(iso: string | number | Date, m: number): string {
  return new Date(new Date(iso).getTime() + m * 60000).toISOString();
}
export function minutesBetween(a: string | number | Date, b: string | number | Date): number {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);
}
/** JSTの「その日の0時からの分」 */
export function jstMin(v: string | number | Date): number {
  const [h, m] = hhmm(v).split(":").map(Number);
  return h * 60 + m;
}

const WD = ["日", "月", "火", "水", "木", "金", "土"];

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatDate(iso: string | null, withTime = true): string {
  if (!iso) return "日付未定";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "日付未定";
  const base = `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`;
  if (!withTime) return base;
  const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0;
  return hasTime ? `${base} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : base;
}

export function relativeDays(iso: string | null, now = new Date()): string | null {
  if (!iso) return null;
  const a = new Date(iso);
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t1 = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const n = Math.round((t1 - t0) / 86400000);
  if (n === 0) return "今日";
  if (n === 1) return "明日";
  if (n === 2) return "明後日";
  if (n < 0) return `${-n}日超過`;
  return `${n}日後`;
}

/** ISO → <input type="datetime-local"> 用 (ローカル時刻) */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${ymd(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** <input type="datetime-local"> → ISO */
export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/** Open-Meteo（キー不要）。今後3時間の降水確率の最大値 */
export async function rainChance(lat: number, lng: number): Promise<number | null> {
  try {
    const r = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=precipitation_probability&forecast_days=1&timezone=Asia%2FTokyo`,
      { cache: "no-store" },
    );
    if (!r.ok) return null;
    const j = (await r.json()) as { hourly?: { time: string[]; precipitation_probability: number[] } };
    const t = j.hourly;
    if (!t) return null;
    const nowKey = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(0, 13).replace(" ", "T");
    const i = Math.max(0, t.time.findIndex((x) => x.startsWith(nowKey)));
    return Math.max(...t.precipitation_probability.slice(i, i + 4));
  } catch {
    return null;
  }
}

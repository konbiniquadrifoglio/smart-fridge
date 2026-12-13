import { cfg } from "./env";
import { jstDate } from "./time";
import type { ConciergeData, RouteStep } from "./types";

/** デモ用の固定シナリオ。仮想の「現在時刻」DEMO_NOW(既定13:10)を基準に全時刻を組み立てる */
export function demoData(): ConciergeData {
  const [h, m] = cfg().demoNow.split(":").map(Number);
  const day = jstDate(new Date());
  const t = (hh: number, mm: number) => new Date(`${day}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+09:00`).toISOString();
  const now = t(h || 13, m || 10);
  const step = (kind: RouteStep["kind"], a: string, b: string, o: Partial<RouteStep>): RouteStep => ({ kind, startAt: a, endAt: b, minutes: Math.round((+new Date(b) - +new Date(a)) / 60000), ...o });

  const steps: RouteStep[] = [
    step("walk", t(13, 18), t(13, 21), { from: "現在地", to: "光が丘駅" }),
    step("train", t(13, 23), t(13, 46), { from: "光が丘", to: "本郷三丁目", line: "都営大江戸線" }),
    step("walk", t(13, 46), t(13, 49), { from: "本郷三丁目", to: "本郷三丁目 丸ノ内線ホーム" }),
    step("train", t(13, 49), t(13, 58), { from: "本郷三丁目", to: "東京", line: "丸ノ内線" }),
    step("walk", t(13, 58), t(14, 0), { from: "東京駅 4a出口", to: "丸の内ビル" }),
  ];
  const event = {
    id: "demo-1",
    title: "現場打合わせ（丸の内ビル 18F）",
    start: t(14, 0),
    end: t(15, 0),
    allDay: false,
    location: "千代田区丸の内2-4-1",
    description: "入館は1F総合受付。担当: 山田様",
  };
  const ev2 = { id: "demo-2", title: "家族で夕食（光が丘）", start: t(19, 0), end: t(21, 0), allDay: false, location: "練馬区光が丘" };

  return {
    now,
    area: "練馬区・光が丘駅周辺",
    coords: { lat: 35.7585, lng: 139.6313 },
    sources: { calendar: "demo", gmail: "demo", routes: "demo", places: "demo", ai: "demo", shopping: "demo", weather: "demo" },
    advice: {
      eventId: event.id,
      eventTitle: event.title,
      leaveAt: t(13, 18),
      body: "14:00の丸の内現場に間に合うには、光が丘駅 13:23発（大江戸線）に乗車必須。丸の内ビル直結の【地下中央口・4a出口】から出ると徒歩2分で最も早く着きます。移動中に雨が降りそうなので傘をお持ちください。",
      chips: [
        { icon: "train", text: "大江戸線 → 本郷三丁目乗換 → 丸ノ内線" },
        { icon: "walk", text: "4a出口直結" },
        { icon: "umbrella", text: "降水確率70%" },
      ],
      umbrella: true,
    },
    agenda: [
      {
        event,
        route: {
          steps,
          departAt: t(13, 18),
          arriveAt: t(14, 0),
          totalMinutes: 42,
          originLabel: "光が丘駅周辺",
          destLabel: "丸の内ビル",
          lineSummary: "大江戸線 → 本郷三丁目乗換 → 丸ノ内線",
          destStation: "東京",
        },
        exit: {
          station: "東京駅",
          line: "丸ノ内線",
          exit: "4a出口",
          headline: "丸ノ内線「東京駅」地下中央口・4a出口すぐ",
          carHint: "前方3号車付近が改札に近くて便利",
          walkSteps: ["丸ノ内線 東京駅で降車（前方3号車付近が改札に近くて便利）", "改札を出て【4a出口（丸の内ビル直結）】へ進む", "エスカレーターを上がると丸ビル地下1階入口です"],
          walkMinutes: 2,
          aiEstimated: true,
          note: "最短・おすすめ",
        },
        exits: [
          { station: "東京駅", line: "丸ノ内線", exit: "4a出口", headline: "丸ノ内線「東京駅」地下中央口・4a出口すぐ", carHint: "前方3号車付近が改札に近くて便利", walkSteps: ["丸ノ内線 東京駅で降車（前方3号車付近が改札に近くて便利）", "改札を出て【4a出口（丸の内ビル直結）】へ進む", "エスカレーターを上がると丸ビル地下1階入口です"], walkMinutes: 2, aiEstimated: true, note: "最短・おすすめ" },
          { station: "東京駅", line: "丸ノ内線", exit: "丸の内地下南口", headline: "丸ノ内線「東京駅」丸の内地下南口", carHint: "後方1号車付近が南口改札に近い", walkSteps: ["丸ノ内線 東京駅で降車（後方1号車付近）", "南改札を出て丸の内地下南口方面へ", "地下通路を直進し丸の内ビルへ（徒歩3分）"], walkMinutes: 3, aiEstimated: true, note: "混雑時の代替・徒歩+1分" },
          { station: "大手町駅", line: "丸ノ内線", exit: "B7出口", headline: "丸ノ内線「大手町駅」B7出口", carHint: "中ほど5号車付近が改札に近い", walkSteps: ["丸ノ内線 大手町で降車（東京駅の1つ手前）", "改札を出てB7出口方面へ", "地上に出て丸の内ビルまで徒歩5分"], walkMinutes: 5, aiEstimated: true, note: "1駅手前・徒歩+3分（東京駅が混雑のとき）" },
        ],
        mailNotes: ["入館証は1F総合受付でQRコード提示（山田様より）"],
        related: { from: "山田様", subject: "【ご案内】本日の打合せ入館について", quote: "丸ビル18F受付にて、自動受付機にQRコードをかざして入館証を発行してください" },
      },
      { event: ev2, mailNotes: [] },
    ],
    spots: [
      { id: "s1", name: "丸ビル内 カフェ・ド・レクセル", kind: "cafe", group: "destination", label: "A", note: "移動先すぐ・電源あり・打合せ前30分空きに最適", url: "https://tabelog.com/tokyo/", urlLabel: "席を予約する", urlHost: "tabelog.com/..." },
      { id: "s2", name: "タイムズ丸の内ビル地下駐車場", kind: "parking", group: "destination", note: "満空状況: 混雑・事前予約可能", url: "https://times-info.jp/", urlLabel: "駐車場を予約する", urlHost: "times-info.jp/..." },
      { id: "s3", name: "丸ビル B2F シェアオフィス（個室）", kind: "coworking", group: "destination", label: "B", note: "リモートワーク・空き時間用", url: "https://suup.jp/", urlLabel: "Web予約する", urlHost: "suup.jp/..." },
      { id: "s4", name: "西友 光が丘店", kind: "supermarket", group: "home", note: "牛乳の在庫あり・帰り道の駅前", url: "https://www.seiyu.co.jp/", urlLabel: "公式サイトを見る", urlHost: "seiyu.co.jp/..." },
    ],
    shopping: [
      { id: "d1", name: "牛乳", quantity: 1, unit: "本", note: "西友光が丘店に在庫あり", done: false },
      { id: "d2", name: "卵", quantity: 1, unit: "パック", done: false },
    ],
    shoppingHint: "※帰宅ルート上の「西友 光が丘店」で立ち寄り推奨",
    focusEventId: event.id,
  };
}


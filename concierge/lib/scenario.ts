/** デモ用の固定シナリオ（光が丘 ⇄ 大門）。実カレンダー連携時の予定とは別に、おでかけプランの計算に使う */
export interface Spot0 {
  c: "観光" | "グルメ" | "カフェ" | "買い物";
  n: string;
  how: string;
  stay: number;
  d: string;
  s?: boolean; // 動作確認用のサンプル（実在の店ではない）
}
export interface LunchOpt { n: string; d: string; ok: boolean; u: string }
export interface Fix { id: "meeting" | "dinner"; t: number; label: string; where: string }

export const HOME_ST = "光が丘";
export const DEST_ST = "大門";
export const CAL_LUNCH = "11:00 ランチ（大門）";
export const LUNCH_START = 11 * 60;
export const LUNCH_END0 = 12 * 60;
export const LUNCH_SKIP_END = 10 * 60 + 55;
export const START_CLOCK = 9 * 60 + 25;

export const LUNCH: LunchOpt[] = [
  { n: "そば処 まるよし", d: "出口から徒歩2分・個室あり", ok: true, u: "https://tabelog.com/" },
  { n: "洋食キッチン 大門", d: "出口から徒歩4分・ランチ予約可", ok: true, u: "https://tabelog.com/" },
  { n: "定食 いっぷく", d: "出口から徒歩3分・予約不可（早めの入店がおすすめ）", ok: false, u: "https://maps.google.com/" },
];

/** 外せない予定（固定できる）。昼食は「固定」だと時間を変えられず、固定なしなら短縮・省略して調整できる */
export const FIX: Fix[] = [
  { id: "meeting", t: 15 * 60, label: "オンライン打合せ", where: "自宅" },
  { id: "dinner", t: 19 * 60, label: "家族で夕食", where: "光が丘" },
];
export const NAMES: Record<string, string> = { lunch: "ランチ", meeting: "オンライン打合せ", dinner: "家族で夕食" };
export const PIN_IDS = Object.keys(NAMES);

export const SPOTS: Record<string, Spot0[]> = {
  大門: [
    { c: "観光", n: "増上寺", how: "大門駅から徒歩約3分", stay: 45, d: "東京タワーを背景にした名刹。境内は散策しやすい" },
    { c: "観光", n: "旧芝離宮恩賜庭園", how: "大門駅から徒歩約5分", stay: 45, d: "都心の大名庭園。ゆっくり散歩向き" },
    { c: "観光", n: "東京タワー", how: "大門駅から徒歩約12分", stay: 90, d: "展望台からの眺め。早い時間帯が空きやすい" },
    { c: "観光", n: "浜離宮恩賜庭園", how: "大門駅から徒歩約12分", stay: 75, d: "潮入りの池がある庭園。海側の景色が楽しめる" },
    { c: "グルメ", n: "そば処 まるよし", how: "1番出口から徒歩2分", stay: 50, d: "個室あり・ランチ予約可", s: true },
    { c: "カフェ", n: "珈琲 大門ステーション", how: "徒歩3分", stay: 40, d: "電源あり・待ち時間に最適", s: true },
    { c: "買い物", n: "大門マート", how: "駅から徒歩1分", stay: 15, d: "飲み物・軽食が買える", s: true },
  ],
  光が丘: [
    { c: "観光", n: "光が丘公園", how: "光が丘駅から徒歩約5分", stay: 60, d: "広い芝生と並木道。散歩やピクニック向き" },
    { c: "買い物", n: "光が丘IMA", how: "光が丘駅から徒歩すぐ", stay: 60, d: "食料品や雑貨がまとめて買えるショッピングセンター" },
    { c: "買い物", n: "西友 光が丘店", how: "駅前（帰り道）", stay: 15, d: "牛乳・卵の買い物はここで" },
    { c: "グルメ", n: "定食 ひかり亭", how: "駅から徒歩2分", stay: 45, d: "日替わり定食が人気", s: true },
    { c: "カフェ", n: "カフェ 光の森", how: "駅から徒歩4分", stay: 40, d: "静かで作業にも向く", s: true },
  ],
};
export const CATS = ["すべて", "観光", "グルメ", "カフェ", "買い物"] as const;

export const DEMO_MAILS = [
  { from: "田中さん", when: "昨日 20:12", subject: "明日のランチ、大門で11:00でOK？", body: "大門駅の改札で待ち合わせでどうでしょう。そのあと食べたいお店を決めましょう…", note: "予定に関連: 11:00 大門で待ち合わせ（ランチの予定と一致）", rel: true },
  { from: "食べログ", when: "今日 08:02", subject: "【ご予約のご案内】本日のランチ予約について", body: "ご予約の店舗が決まりましたら、このメールのリンクから席を確保できます…", note: "予定に関連: ランチの店を予約するなら「おでかけ」タブのお店から", rel: true },
  { from: "配送サービス", when: "昨日 15:40", subject: "お荷物のお届け予定", body: "本日 18:00〜20:00 にお届け予定です…", note: "", rel: false },
  { from: "経理", when: "昨日 11:05", subject: "12月分 請求書の送付", body: "添付をご確認ください…", note: "", rel: false },
];
export const DEMO_SHOP = [
  { id: "d1", n: "牛乳", q: "1本" },
  { id: "d2", n: "卵", q: "1パック" },
];

import type { AnalyzeResult, Dispatch, Worker } from "./types";

/** NEXT_PUBLIC_DEMO=1 でデモモード（サンプルデータ自動投入・AIは擬似解析・Supabase無効） */
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

const DAY = 86400000;
function at(offsetDays: number, h: number, m = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function demoSeed(): { workers: Worker[]; dispatches: Dispatch[] } {
  const now = new Date().toISOString();
  const w = (n: number, name: string, company: string, phone: string, role: string, note: string): Worker => ({
    id: `00000000-0000-4000-8000-00000000010${n}`, name, company, phone, role, note, created_at: now,
  });
  const workers = [
    w(1, "田中 一郎", "田中内装", "090-1111-2222", "内装", "朝は7時から対応可"),
    w(2, "鈴木 健", "鈴木電気工事", "090-3333-4444", "電気", "第二種電気工事士"),
    w(3, "佐藤 美咲", "佐藤塗装", "080-5555-6666", "塗装", ""),
    w(4, "高橋 大輔", "高橋設備", "070-7777-8888", "水道", "夜間は要相談"),
  ];
  const id = (n: number) => `00000000-0000-4000-8000-00000000020${n}`;
  const d = (n: number, p: Partial<Dispatch>): Dispatch => ({
    id: id(n), status: "未手配", site_name: "", address: "", work_date: null, client_name: "", source: "手動",
    parking_status: "要確認", parking_note: "", materials: [], notes: "", summary: "", assigned_worker_ids: [],
    created_at: now, updated_at: now, ...p,
  });
  const m = (...items: [string, boolean?][]) => items.map(([name, checked]) => ({ name, checked: !!checked }));
  const dispatches = [
    d(1, { status: "未手配", site_name: "グランメゾン世田谷 302号室", address: "東京都世田谷区代沢1-2-3", work_date: at(1, 8), client_name: "山田建設 佐藤様", source: "LINE", parking_status: "なし", parking_note: "近隣コインパーキング利用", materials: m(["石膏ボード 12.5mm x 20枚"], ["ビス 41mm"]), notes: "エレベーター養生あり", summary: "302号室の内装工事。8時入り。" }),
    d(2, { status: "調整中", site_name: "青葉台クリニック 改装", address: "神奈川県横浜市青葉区青葉台2-5-1", work_date: at(2, 9), client_name: "ミライ設計 木村様", source: "メール", parking_status: "要確認", materials: m(["コンセント 8口", true], ["VVFケーブル 2.0mm 100m"]), summary: "クリニック内の電気配線やり替え。" }),
    d(3, { status: "手配済", site_name: "桜ヶ丘ビル 外壁塗装", address: "東京都多摩市桜ヶ丘4-10", work_date: at(5, 8, 30), client_name: "丸井工務店", source: "PDF", parking_status: "あり", parking_note: "敷地内に2台", materials: m(["外壁用塗料 16kg", true], ["養生シート", true], ["ローラー", true]), assigned_worker_ids: ["00000000-0000-4000-8000-000000000103"], summary: "外壁塗装2日間の1日目。" }),
    d(4, { status: "未手配", site_name: "ハイツ緑町 給湯器交換", address: "東京都三鷹市下連雀3-1-8", work_date: at(0, 15), client_name: "緑町管理組合", source: "SMS", parking_status: "あり", materials: m(["給湯器 24号"], ["配管部材セット"]), notes: "本日午後。立会い必須", summary: "給湯器の交換（当日）。" }),
    d(5, { status: "調整中", site_name: "西荻 古民家カフェ 内装", address: "東京都杉並区西荻南3-7", work_date: at(9, 10), client_name: "カフェ・ノラ 小川様", source: "LINE", parking_status: "なし", parking_note: "路上不可。台車搬入", materials: m(["杉板 15mm x 30枚"], ["蝶番"]), assigned_worker_ids: ["00000000-0000-4000-8000-000000000101"] }),
    d(6, { status: "未手配", site_name: "（日付未定）倉庫 照明LED化", address: "埼玉県川口市栄町1-2", work_date: null, client_name: "川口物流", source: "メール", parking_status: "あり", materials: m(["LEDベースライト 40W x 24台"]), summary: "日程調整待ち。" }),
    d(7, { status: "手配済", site_name: "駅前マンション 共用部クロス", address: "東京都練馬区豊玉北5-1", work_date: at(3, 9), client_name: "山田建設", source: "手動", parking_status: "あり", materials: m(["クロス 100m", true]), assigned_worker_ids: ["00000000-0000-4000-8000-000000000101", "00000000-0000-4000-8000-000000000103"] }),
  ];
  // 調整中案件(2)は鈴木さんを割当
  dispatches[1].assigned_worker_ids = ["00000000-0000-4000-8000-000000000102"];
  return { workers, dispatches };
}

/** デモ用の擬似AI解析（正規表現ベース。実際のGeminiではありません） */
export async function mockAnalyze(text: string, file: File | null): Promise<AnalyzeResult> {
  await new Promise((r) => setTimeout(r, 900));
  const t = text.trim();
  const base: AnalyzeResult = {
    site_name: null, address: null, work_date: null, client_name: null, source: null,
    parking_status: null, parking_note: null, materials: [], notes: null, summary: null,
  };
  if (!t) {
    // ファイルのみ: サンプル結果を返す
    const d = new Date(Date.now() + 4 * DAY);
    d.setHours(8, 0, 0, 0);
    return {
      site_name: "あおぞらタワー 12階 事務所原状回復", address: "東京都港区芝浦2-3-4", work_date: d.toISOString(),
      client_name: "芝浦ファシリティ 中村様", source: file?.type === "application/pdf" ? "PDF" : "LINE",
      parking_status: "なし", parking_note: "地下搬入口を事前予約", materials: ["軽鉄下地 LGS 45mm x 40本", "石膏ボード 9.5mm x 30枚", "養生ボード"],
      notes: "（デモ）添付ファイルの解析結果例です", summary: "事務所の原状回復工事。8時入り、搬入口の予約が必要。",
    };
  }
  const today = new Date();
  let date: Date | null = null;
  const md = t.match(/(\d{1,2})\s*[\/月]\s*(\d{1,2})\s*日?/);
  if (md) {
    date = new Date(today.getFullYear(), Number(md[1]) - 1, Number(md[2]));
    if (date.getTime() < today.getTime() - DAY) date.setFullYear(date.getFullYear() + 1);
  } else if (/明後日/.test(t)) date = new Date(today.getTime() + 2 * DAY);
  else if (/明日/.test(t)) date = new Date(today.getTime() + DAY);
  else if (/今日|本日/.test(t)) date = new Date(today);
  if (date) {
    const tm = t.match(/(\d{1,2})\s*(?:時|:)\s*(\d{2})?/);
    date.setHours(tm ? Number(tm[1]) : 0, tm?.[2] ? Number(tm[2]) : 0, 0, 0);
  }
  const addr = t.match(/(?:東京都|北海道|(?:京都|大阪)府|.{2,3}県)[^\s、。\n]{2,30}/);
  const site = t.match(/([^\s、。\n]{2,20}(?:マンション|ビル|ハイツ|邸|現場|クリニック|ホテル|倉庫|工場|店))\s*([0-9０-９]{2,4}号室)?/);
  const client = t.match(/([^\s、。\n]{2,12}(?:建設|工務店|設計|不動産|管理|商事))\s*([^\s、。\n]{1,4}(?:様|さん))?/);
  const parkNo = /駐車(?:場)?[^。\n]{0,8}(?:なし|不可|無し|ない)|停め(?:られ|れ)ない/.test(t);
  const parkYes = /駐車(?:場)?[^。\n]{0,8}(?:あり|可|OK|有)/.test(t);
  const mats = [...t.matchAll(/([^\s、。\n:：]{2,20}\s*(?:\d+(?:\.\d+)?\s*(?:mm|cm|m|kg|枚|本|台|個|箱|袋|セット))(?:\s*[xX×]\s*\d+\s*(?:枚|本|台|個|箱|袋|セット))?)/g)].map((x) => x[1].trim());
  return {
    ...base,
    site_name: site ? `${site[1]}${site[2] ? " " + site[2] : ""}` : null,
    address: addr?.[0] ?? null,
    work_date: date ? date.toISOString() : null,
    client_name: client ? `${client[1]}${client[2] ? " " + client[2] : ""}` : null,
    source: "LINE",
    parking_status: parkNo ? "なし" : parkYes ? "あり" : "要確認",
    parking_note: parkNo ? "駐車不可の記載あり" : null,
    materials: mats.slice(0, 8),
    notes: "（デモ）簡易解析の結果です。実際はGeminiが高精度に抽出します。",
    summary: t.replace(/\s+/g, " ").slice(0, 60),
  };
}

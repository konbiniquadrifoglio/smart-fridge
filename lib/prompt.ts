import type { Category, Storage } from "./types";

export const CATEGORY_LIST: Category[] = ["肉・魚", "野菜・果物", "乳製品・卵", "調味料・その他"];
export const STORAGE_LIST: Storage[] = ["冷蔵", "冷凍", "常温"];

export const PROMPT = `あなたは家庭用冷蔵庫の在庫管理アシスタントです。
写真に写っている「食材そのもの」をすべて見つけ、JSON配列だけを返してください（説明文は不要）。
容器・袋・調理済み料理・食器・人物は無視し、食材として登録できるものだけを挙げてください。
同じ食材が複数写っていても1件にまとめてください。

各要素のフィールド:
- name: 食材名（日本語、例: 豚こま切れ肉、キャベツ、牛乳）
- category: "肉・魚" / "野菜・果物" / "乳製品・卵" / "調味料・その他" のいずれか
- storage: "冷蔵" / "冷凍" / "常温" のいずれか（最も一般的な保存場所。玉ねぎ・じゃがいも・パン・缶詰・調味料などは常温）
- daysUntilExpiry: 購入から食べ切るまでの世間一般的な日持ち日数の目安（整数）
  目安: 生肉=3, 生魚=2, 葉物野菜=5, 根菜=14, 牛乳=7, 卵=14, ヨーグルト=10, 豆腐=4, 冷凍食品=30
パッケージに賞味期限の印字が読み取れる場合は、今日からの残り日数を優先してください。
食材が見当たらなければ空配列 [] を返してください。`;

export type AnalyzeMode = "multi" | "pair";

/** 商品名の写真(1枚目)と賞味期限の写真(2枚目)から、1品を登録するためのプロンプト */
export function pairPrompt(today: string, hasLabel: boolean) {
  return `あなたは家庭用冷蔵庫の在庫管理アシスタントです。今日は ${today} です。
${hasLabel ? "1枚目は商品（パッケージ）の写真、2枚目は賞味期限・消費期限の表示部分の写真です。" : "1枚の写真は商品（パッケージ）です。賞味期限の写真はありません。"}
商品1品分の情報を、要素が1つだけのJSON配列で返してください（説明文は不要）。

フィールド:
- name: 商品名（日本語。メーカー名や容量は省き、例: 牛乳、絹ごし豆腐、豚こま切れ肉）
- category: "肉・魚" / "野菜・果物" / "乳製品・卵" / "調味料・その他" のいずれか
- storage: "冷蔵" / "冷凍" / "常温" のいずれか（最も一般的な保存場所。玉ねぎ・じゃがいも・パン・缶詰・調味料などは常温）
- daysUntilExpiry: 世間一般的な日持ち日数の目安（整数）。年月日が読めた場合は使われません
- expiryYear / expiryMonth / expiryDay: ${hasLabel ? `2枚目の賞味期限（消費期限）の「西暦の年」「月」「日」を、それぞれ整数で別々に読み取る。
    ・年は西暦4桁にする。「26.12.20」のような2桁は 2026。和暦は西暦に直す（令和/R=2018+年、平成/H=1988+年）
    ・「2026.12.20」「26/12/20」「12月20日」「20.12.26」のような並びの違いに注意し、年・月・日を取り違えない
    ・年の表示が無い場合は 0。今日以降で最も近い年として扱われる
    ・日が無く年月だけの場合は expiryDay を 0（その月の末日になる）
    ・「2028. 8/AK」のように年月の後ろに英字や記号（工場・ロット記号）が付く場合、それは無視する。この例は expiryYear=2028, expiryMonth=8, expiryDay=0
    ・「賞味期限」の文字の近くにある日付を優先する。製造日や他の数字（容量・住所）と取り違えない
    ・読み取れない項目は 0` : "すべて 0"}`;
}

/** 年・月・日（別々に読み取った整数）から YYYY-MM-DD を作る。作れなければ undefined */
export function composeDate(x: any, today: string): string | undefined {
  const n = (v: unknown) => Math.round(Number(v)) || 0;
  let y = n(x.expiryYear);
  const m = n(x.expiryMonth);
  let d = n(x.expiryDay);
  if (typeof x.expiryDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.expiryDate) && !m) {
    [y, , d] = x.expiryDate.split("-").map(Number); // 旧形式の返答
    return composeDate({ expiryYear: y, expiryMonth: Number(x.expiryDate.slice(5, 7)), expiryDay: d }, today);
  }
  if (m < 1 || m > 12) return undefined;
  if (y > 0 && y < 100) y += 2000;
  const t = today.split("-").map(Number);
  if (!y) {
    // 年が無い: 今日以降で最も近い年
    y = t[0];
    const dd = d || new Date(y, m, 0).getDate();
    if (y * 10000 + m * 100 + dd < t[0] * 10000 + t[1] * 100 + t[2]) y += 1;
  }
  if (y < 2000 || y > 2100) return undefined;
  const last = new Date(y, m, 0).getDate();
  if (d === 0) d = last;
  if (d < 1 || d > last) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** AIの出力を検証して、アプリで使える形に整える */
export function sanitizeItems(arr: unknown, today: string) {
  return (Array.isArray(arr) ? arr : [])
    .filter((x) => x && typeof x.name === "string" && x.name.trim())
    .map((x) => ({
      name: String(x.name).trim().slice(0, 30),
      category: (CATEGORY_LIST.includes(x.category) ? x.category : "調味料・その他") as Category,
      storage: (STORAGE_LIST.includes(x.storage) ? x.storage : "冷蔵") as Storage,
      daysUntilExpiry: Math.min(365, Math.max(0, Math.round(Number(x.daysUntilExpiry)) || 7)),
      ...(composeDate(x, today) ? { expiryDate: composeDate(x, today) } : {}),
    }));
}

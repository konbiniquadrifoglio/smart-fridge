import type { CalEvent, MailSnippet, RelatedMail } from "./types";

const KEY = /(QR|ＱＲ|入館|入場|受付|ゲスト|来訪|パスコード|暗証|予約番号|確認番号|チケット|集合|ロビー|\d+F|階|エントランス|ご案内)/i;
const STOP = new Set(["打合せ", "打ち合わせ", "会議", "ミーティング", "meeting", "予定", "ご案内", "お知らせ", "確認", "本日", "について", "のご"]);

const tokens = (s: string) =>
  [...new Set(s.split(/[\s　()（）【】\[\]「」『』・,、。/:：\-_@<>]+/).map((t) => t.toLowerCase()).filter((t) => t.length >= 2 && !STOP.has(t)))];
const text = (m: MailSnippet) => `${m.subject} ${m.body || m.snippet}`;

/** メールが予定にどれだけ関係しそうか（共通語の数。長い語・送信者名の一致は重く） */
export function relevance(m: MailSnippet, e: CalEvent): number {
  const hay = text(m).toLowerCase();
  const sender = m.from.toLowerCase();
  const evText = `${e.title} ${e.location ?? ""} ${e.description ?? ""}`.toLowerCase();
  let score = 0;
  for (const t of tokens(`${e.title} ${e.location ?? ""}`)) if (hay.includes(t)) score += t.length >= 4 ? 2 : 1;
  for (const t of tokens(m.from)) if (t.length >= 2 && evText.includes(t)) score += 3;
  if (sender && evText.includes(sender)) score += 3;
  if (KEY.test(hay) && score > 0) score += 1;
  return score;
}

/** 予定に関係しそうなメールを優先して最大n件に絞る（予約・入館系キーワードも加点） */
export function rankMails(mails: MailSnippet[], events: CalEvent[], n = 15): MailSnippet[] {
  const sc = (m: MailSnippet) => Math.max(0, ...events.map((e) => relevance(m, e))) * 10 + (KEY.test(text(m)) ? 3 : 0);
  return [...mails].sort((a, b) => sc(b) - sc(a) || Date.parse(b.date) - Date.parse(a.date)).slice(0, n);
}

/** Geminiが使えない時の代替: 関連メールから入館方法・QR案内などの文を抜き出す */
export function ruleBasedMail(e: CalEvent, mails: MailSnippet[]): { notes: string[]; related?: RelatedMail } {
  const best = mails.map((m) => ({ m, s: relevance(m, e) })).filter((x) => x.s >= 2).sort((a, b) => b.s - a.s)[0]?.m;
  if (!best) return { notes: [] };
  const sentences = (best.body || best.snippet).split(/(?<=[。！!？?])|\n/).map((s) => s.trim()).filter(Boolean);
  const hits = sentences.filter((s) => KEY.test(s) && !/^https?:\/\//.test(s)).map((s) => (s.length > 70 ? `${s.slice(0, 68)}…` : s));
  const who = best.from || "メール";
  return {
    notes: hits.slice(0, 2).map((s) => `${s}（${who}より）`),
    related: { from: who, subject: best.subject, quote: hits[0] ?? best.snippet.slice(0, 80) },
  };
}

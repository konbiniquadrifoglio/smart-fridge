import { cfg } from "./env";
import { dayRange } from "./time";
import type { CalEvent, MailSnippet } from "./types";

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const c = cfg();
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: c.googleClientId,
      client_secret: c.googleClientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!r.ok) throw new Error(`token refresh failed: ${r.status}`);
  return ((await r.json()) as { access_token: string }).access_token;
}

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

interface RawEvent {
  id: string; status?: string; summary?: string; location?: string; description?: string; hangoutLink?: string;
  start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string };
  attendees?: { self?: boolean; responseStatus?: string }[];
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
}

/** 当日(JST 0:00〜23:59)の予定。選択中の全カレンダーを統合（最大6件）。辞退した予定は除く */
export async function fetchTodayEvents(token: string, now: Date): Promise<{ events: CalEvent[]; calendars: number }> {
  const { min, max } = dayRange(now);
  let cals: { id: string; name: string }[] = [{ id: "primary", name: "primary" }];
  try {
    const r = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader", { headers: auth(token), cache: "no-store" });
    if (r.ok) {
      const j = (await r.json()) as { items?: { id: string; summary?: string; selected?: boolean }[] };
      const sel = (j.items ?? []).filter((c) => c.selected).slice(0, 6).map((c) => ({ id: c.id, name: c.summary ?? c.id }));
      if (sel.length) cals = sel;
    }
  } catch {}
  const per = await Promise.all(
    cals.map(async (c) => {
      const u = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(c.id)}/events`);
      u.search = new URLSearchParams({ timeMin: min, timeMax: max, singleEvents: "true", orderBy: "startTime", maxResults: "25" }).toString();
      const r = await fetch(u, { headers: auth(token), cache: "no-store" });
      if (!r.ok) {
        if (c.id === "primary" || cals.length === 1) throw new Error(`calendar ${r.status}`);
        return [] as CalEvent[];
      }
      const j = (await r.json()) as { items?: RawEvent[] };
      return (j.items ?? [])
        .filter((e) => e.status !== "cancelled" && !e.attendees?.some((a) => a.self && a.responseStatus === "declined"))
        .map<CalEvent>((e) => ({
          id: e.id,
          title: e.summary || "(無題)",
          start: e.start?.dateTime ?? `${e.start?.date}T00:00:00+09:00`,
          end: e.end?.dateTime ?? `${e.end?.date}T00:00:00+09:00`,
          allDay: !e.start?.dateTime,
          location: e.location,
          description: e.description,
          meetUrl: e.hangoutLink ?? e.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri,
          calendar: c.name,
        }));
    }),
  );
  const seen = new Set<string>();
  const events = per.flat().filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true))).sort((a, b) => +new Date(a.start) - +new Date(b.start));
  return { events, calendars: cals.length };
}

function decode(data: string, charset?: string): string {
  const buf = Buffer.from(data, "base64url");
  try {
    return new TextDecoder(charset || "utf-8").decode(buf);
  } catch {
    return buf.toString("utf8");
  }
}
interface Part { mimeType?: string; headers?: { name: string; value: string }[]; body?: { data?: string }; parts?: Part[] }
function bodyOf(p: Part): string {
  const find = (x: Part, type: string): Part | undefined => (x.mimeType === type && x.body?.data ? x : x.parts?.map((c) => find(c, type)).find(Boolean));
  const plain = find(p, "text/plain");
  const part = plain ?? find(p, "text/html");
  if (!part?.body?.data) return "";
  const ct = part.headers?.find((h) => h.name.toLowerCase() === "content-type")?.value ?? "";
  let t = decode(part.body.data, /charset="?([\w-]+)/i.exec(ct)?.[1]);
  if (!plain) t = t.replace(/<(style|script)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n").replace(/<[^>]+>/g, "");
  // 引用部分（返信の過去文）を落とす
  t = t.split(/\r?\n/).filter((l) => !l.startsWith(">")).join("\n").split(/\n-{3,}\s*(Original Message|元のメッセージ)|\nOn .+ wrote:|\n.+さんが書きました/)[0];
  return t.replace(/[ \t　]+/g, " ").replace(/\n{2,}/g, "\n").trim().slice(0, 1200);
}

/** 直近48時間の受信メール（プロモ/SNS除外）。件名・スニペット・本文テキストを返す（最大25件取得→呼び出し側で15件に絞る） */
export async function fetchRecentMails(token: string): Promise<MailSnippet[]> {
  const q = "newer_than:2d in:inbox -category:promotions -category:social";
  const l = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&q=${encodeURIComponent(q)}`, { headers: auth(token), cache: "no-store" });
  if (!l.ok) throw new Error(`gmail list ${l.status}`);
  const ids = ((await l.json()) as { messages?: { id: string }[] }).messages ?? [];
  const out = await Promise.all(
    ids.map(async ({ id }) => {
      const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, { headers: auth(token), cache: "no-store" });
      if (!r.ok) return null;
      const m = (await r.json()) as { snippet?: string; payload?: Part };
      const h = (n: string) => m.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? "";
      return { id, subject: h("subject"), from: h("from").replace(/<.*>/, "").replace(/"/g, "").trim(), snippet: m.snippet ?? "", body: m.payload ? bodyOf(m.payload) : "", date: h("date") } as MailSnippet;
    }),
  );
  return out.filter((x): x is MailSnippet => !!x);
}

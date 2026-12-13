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

/** 当日(JST 0:00〜23:59)の予定 */
export async function fetchTodayEvents(token: string, now: Date): Promise<CalEvent[]> {
  const { min, max } = dayRange(now);
  const u = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  u.search = new URLSearchParams({ timeMin: min, timeMax: max, singleEvents: "true", orderBy: "startTime", maxResults: "25" }).toString();
  const r = await fetch(u, { headers: auth(token), cache: "no-store" });
  if (!r.ok) throw new Error(`calendar ${r.status}`);
  const j = (await r.json()) as { items?: any[] };
  return (j.items ?? [])
    .filter((e) => e.status !== "cancelled")
    .map((e) => ({
      id: e.id as string,
      title: (e.summary as string) || "(無題)",
      start: e.start?.dateTime ?? `${e.start?.date}T00:00:00+09:00`,
      end: e.end?.dateTime ?? `${e.end?.date}T00:00:00+09:00`,
      allDay: !e.start?.dateTime,
      location: e.location as string | undefined,
      description: e.description as string | undefined,
    }));
}

/** 直近48時間の受信メール（プロモ/SNS除外）最大15件の件名・スニペット */
export async function fetchRecentMails(token: string): Promise<MailSnippet[]> {
  const q = "newer_than:2d in:inbox -category:promotions -category:social";
  const l = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=15&q=${encodeURIComponent(q)}`,
    { headers: auth(token), cache: "no-store" },
  );
  if (!l.ok) throw new Error(`gmail list ${l.status}`);
  const ids = ((await l.json()) as { messages?: { id: string }[] }).messages ?? [];
  const out = await Promise.all(
    ids.map(async ({ id }) => {
      const r = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        { headers: auth(token), cache: "no-store" },
      );
      if (!r.ok) return null;
      const m = (await r.json()) as { snippet?: string; payload?: { headers?: { name: string; value: string }[] } };
      const h = (n: string) => m.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? "";
      return { id, subject: h("subject"), from: h("from").replace(/<.*>/, "").replace(/"/g, "").trim(), snippet: m.snippet ?? "", date: h("date") } as MailSnippet;
    }),
  );
  return out.filter((x): x is MailSnippet => !!x);
}

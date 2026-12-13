import { generateInsights, type AiEvent, type AiInsights } from "./ai";
import { demoData } from "./demo";
import { cfg } from "./env";
import { fetchRecentMails, fetchTodayEvents, refreshAccessToken } from "./google";
import { areaName, destinationSpots, groceryStops } from "./places";
import { planTransit } from "./routes";
import { listUnpurchased, shoppingConfigured } from "./shopping";
import { rankMails, ruleBasedMail } from "./mail";
import { hhmm, minutesBetween } from "./time";
import type { AgendaItem, ExitGuide, Advice, CalEvent, ConciergeData, LatLng, MailSnippet, RoutePlan, ShoppingItem, Sources, Spot } from "./types";
import { rainChance } from "./weather";

const settle = async <T>(p: Promise<T>, fallback: T, label: string): Promise<{ v: T; ok: boolean }> => {
  try {
    return { v: await p, ok: true };
  } catch (e) {
    console.error(`[concierge] ${label} failed:`, (e as Error).message);
    return { v: fallback, ok: false };
  }
};

/** 現在地・カレンダー・Gmail・買い物リストを統合して、ホーム画面/Webhookが使うデータを作る */
export async function buildConcierge(o: { coords: LatLng; refreshToken?: string }): Promise<ConciergeData> {
  const c = cfg();
  const googleReady = !!(o.refreshToken && c.googleClientId && c.googleClientSecret);

  // ── デモモード（Google未接続）：固定シナリオ。買い物リストだけSupabaseがあれば実データ
  if (!googleReady) {
    const d = demoData();
    if (shoppingConfigured()) {
      const s = await settle(listUnpurchased(), [] as ShoppingItem[], "supabase");
      if (s.ok) {
        d.shopping = s.v;
        d.sources.shopping = "live";
      }
    }
    return d;
  }

  // ── 本番モード
  const now = new Date();
  const sources: Sources = { calendar: "off", gmail: "off", routes: "off", places: "off", ai: "off", shopping: "off", weather: "off" };
  const token = await refreshAccessToken(o.refreshToken!);

  const [ev, ml, sh, area, rain] = await Promise.all([
    settle(fetchTodayEvents(token, now), { events: [] as CalEvent[], calendars: 0 }, "calendar"),
    settle(fetchRecentMails(token), [] as MailSnippet[], "gmail"),
    shoppingConfigured() ? settle(listUnpurchased(), [] as ShoppingItem[], "supabase") : Promise.resolve({ v: [] as ShoppingItem[], ok: false }),
    c.mapsKey ? settle(areaName(o.coords), "現在地", "geocode") : Promise.resolve({ v: "現在地", ok: false }),
    settle(rainChance(o.coords.lat, o.coords.lng), null, "weather"),
  ]);
  const events = ev.v.events;
  const mails = rankMails(ml.v, events, 15);
  sources.calendar = ev.ok ? "live" : "off";
  sources.gmail = ml.ok ? "live" : "off";
  sources.shopping = sh.ok ? "live" : "off";
  sources.places = c.mapsKey && area.ok ? "live" : "off";
  sources.weather = rain.ok && rain.v != null ? "live" : "off";

  // 経路: これから始まる場所付きの予定を最大2件
  const upcoming = events.filter((e) => !e.allDay && +new Date(e.end) > +now);
  const targets = upcoming.filter((e) => e.location && !/^https?:\/\//.test(e.location) && +new Date(e.start) > +now).slice(0, 2);
  const routes = await Promise.all(targets.map((e) => settle(planTransit(o.coords, e.location!, new Date(e.start), area.v.split("・").pop() ?? "現在地"), null as RoutePlan | null, "routes")));
  const routeOf = new Map<string, RoutePlan>();
  targets.forEach((e, i) => routes[i].v && routeOf.set(e.id, routes[i].v!));
  if (c.mapsKey && targets.length) sources.routes = routes.some((r) => r.ok) ? "live" : "off";

  const first = targets.find((e) => routeOf.has(e.id));
  const firstRoute = first ? routeOf.get(first.id) : undefined;

  // 周辺スポット（目的地周辺 / 帰り道の買い物）
  const spots: Spot[] = [];
  if (c.mapsKey) {
    const gap = firstRoute ? minutesBetween(firstRoute.arriveAt, first!.start) : 0;
    const [dst, gro] = await Promise.all([
      firstRoute?.dest ? settle(destinationSpots(firstRoute.dest), [] as Spot[], "places-dest") : Promise.resolve({ v: [] as Spot[], ok: true }),
      sh.v.length ? settle(groceryStops(o.coords, true), [] as Spot[], "places-grocery") : Promise.resolve({ v: [] as Spot[], ok: true }),
    ]);
    void gap;
    spots.push(...gro.v, ...dst.v);
    spots.filter((s) => s.group === "destination" && (s.kind === "cafe" || s.kind === "coworking")).forEach((s, i) => (s.label = "AB"[i]));
    sources.places = dst.ok && gro.ok ? "live" : "off";
  }

  // Geminiで統合
  let ai: AiInsights | null = null;
  try {
    ai = await generateInsights({ now, area: area.v, events: upcoming.slice(0, 5).map((e) => ({ event: e, route: routeOf.get(e.id) })), mails, shopping: sh.v, rain: rain.v });
    sources.ai = ai ? "live" : "off";
  } catch (e) {
    console.error("[concierge] gemini failed:", (e as Error).message);
  }
  const aiOf = new Map<string, AiEvent>((ai?.events ?? []).map((x) => [x.id, x]));

  const agenda: AgendaItem[] = events.map((event) => {
    const route = routeOf.get(event.id);
    const a = aiOf.get(event.id);
    const lastLine = route ? [...route.steps].reverse().find((s) => s.kind !== "walk")?.line : undefined;
    const station = a?.station || route?.destStation;
    const mk = (x: Omit<AiEvent, "id">, st?: string): ExitGuide | undefined => {
      const s = x.station || st;
      if (!s || !x.exit) return undefined;
      const nm = s.endsWith("駅") ? s : `${s}駅`;
      const ln = x.line || lastLine;
      return { station: nm, line: ln, exit: x.exit, headline: `${ln ?? ""}「${nm}」${x.exit}すぐ`, carHint: x.carHint || undefined, walkSteps: x.walkSteps ?? [], walkMinutes: x.walkMinutes, note: x.note || undefined, aiEstimated: true };
    };
    const primary = a ? mk(a, station) : undefined;
    const exits = primary ? [primary, ...(a?.alternatives ?? []).map((x) => mk(x as AiEvent)).filter((x): x is ExitGuide => !!x)] : undefined;
    return {
      exits,
      event,
      route,
      ...mailInfo(event, a, mails),
      exit:
        station && a?.exit
          ? {
              station: station.endsWith("駅") ? station : `${station}駅`,
              line: a.line || lastLine,
              exit: a.exit,
              headline: `${a.line || lastLine || ""}「${station}${station.endsWith("駅") ? "" : "駅"}」${a.exit}すぐ`,
              carHint: a.carHint || undefined,
              walkSteps: a.walkSteps ?? [],
              walkMinutes: a.walkMinutes,
              aiEstimated: true,
            }
          : undefined,
    };
  });

  const advice = buildAdvice({ now, first, firstRoute, ai, rain: rain.v, shopping: sh.v, nextEvent: upcoming[0] });
  return {
    now: now.toISOString(),
    area: area.v,
    coords: o.coords,
    sources,
    advice,
    agenda,
    spots,
    shopping: sh.v,
    shoppingHint: spots.find((s) => s.group === "home") ? `※帰宅ルート上の「${spots.find((s) => s.group === "home")!.name}」で立ち寄り推奨` : undefined,
    focusEventId: first?.id,
    stats: { events: events.length, mails: mails.length, calendars: ev.v.calendars },
  };
}

function buildAdvice(a: { now: Date; first?: CalEvent; firstRoute?: RoutePlan; ai: AiInsights | null; rain: number | null; shopping: ShoppingItem[]; nextEvent?: CalEvent }): Advice {
  const umbrella = (a.rain ?? 0) >= 50;
  if (a.first && a.firstRoute) {
    const r = a.firstRoute;
    const train = r.steps.find((s) => s.kind !== "walk");
    const body =
      a.ai?.body ||
      `${hhmm(a.first.start)}の「${a.first.title}」に間に合うには、${train ? `${train.from}駅 ${hhmm(train.startAt)}発（${train.line}）に乗車` : "早めの出発"}が必要です。${umbrella ? "移動中に雨が降りそうなので傘をお持ちください。" : ""}`;
    const chips: Advice["chips"] = [];
    if (r.lineSummary) chips.push({ icon: "train", text: r.lineSummary });
    if (umbrella) chips.push({ icon: "umbrella", text: `降水確率${a.rain}%` });
    return { eventId: a.first.id, eventTitle: a.first.title, leaveAt: r.departAt, body, chips, umbrella };
  }
  return {
    eventId: a.nextEvent?.id,
    eventTitle: a.nextEvent?.title,
    body: a.ai?.body || (a.nextEvent ? `次の予定は ${hhmm(a.nextEvent.start)}「${a.nextEvent.title}」です。場所が未登録のため経路は計算できません。` : "今日はこのあと予定がありません。ゆっくり過ごしましょう。"),
    chips: umbrella ? [{ icon: "umbrella", text: `降水確率${a.rain}%` }] : [],
    umbrella,
  };
}

/** メール由来のメモ: Geminiの抽出を優先し、無ければルールベースで補う */
function mailInfo(event: CalEvent, a: AiEvent | undefined, mails: MailSnippet[]): Pick<AgendaItem, "mailNotes" | "related"> {
  const notes = (a?.mailNotes ?? []).filter(Boolean);
  if (notes.length) return { mailNotes: notes, related: a?.mailQuote ? { from: a.mailFrom || "メール", subject: "", quote: a.mailQuote } : undefined };
  const r = ruleBasedMail(event, mails);
  return { mailNotes: r.notes, related: r.related };
}

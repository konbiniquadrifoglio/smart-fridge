export type LatLng = { lat: number; lng: number };
export type SourceState = "live" | "demo" | "off";

export interface Sources {
  calendar: SourceState;
  gmail: SourceState;
  routes: SourceState;
  places: SourceState;
  ai: SourceState;
  shopping: SourceState;
  weather: SourceState;
}

export interface CalEvent {
  id: string;
  title: string;
  start: string; // ISO
  end: string;
  allDay: boolean;
  location?: string;
  description?: string;
  meetUrl?: string;
  calendar?: string;
}

export interface MailSnippet {
  id: string;
  subject: string;
  from: string;
  snippet: string;
  body?: string;
  date: string;
}

export interface RouteStep {
  kind: "walk" | "train" | "bus";
  from?: string;
  to?: string;
  line?: string;
  startAt: string;
  endAt: string;
  minutes: number;
}

export interface RoutePlan {
  steps: RouteStep[];
  departAt: string; // 今いる場所を出るリミット
  arriveAt: string;
  totalMinutes: number;
  originLabel: string;
  destLabel: string;
  lineSummary: string; // 例: 大江戸線 → 本郷三丁目乗換 → 丸ノ内線
  destStation?: string;
  dest?: LatLng;
}

export interface ExitGuide {
  station: string;
  line?: string;
  exit: string;
  headline: string; // 丸ノ内線「東京駅」地下中央口・4a出口すぐ
  carHint?: string;
  walkSteps: string[];
  walkMinutes?: number;
  aiEstimated: boolean;
  note?: string; // 例: 「1駅手前・徒歩+3分」
}

export interface RelatedMail {
  from: string;
  subject: string;
  quote: string;
}

export interface AgendaItem {
  event: CalEvent;
  route?: RoutePlan;
  exit?: ExitGuide;
  exits?: ExitGuide[]; // 降車駅・出口の候補（先頭がおすすめ）
  mailNotes: string[];
  related?: RelatedMail;
}

export interface Spot {
  id: string;
  name: string;
  kind: "cafe" | "parking" | "coworking" | "supermarket" | "drugstore";
  group: "destination" | "home";
  note: string;
  url?: string;
  urlLabel: string;
  urlHost?: string;
  label?: string; // A / B
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  note?: string;
  done: boolean;
}

export interface Advice {
  eventId?: string;
  eventTitle?: string;
  leaveAt?: string;
  body: string;
  chips: { icon: "train" | "walk" | "umbrella" | "info"; text: string }[];
  umbrella: boolean;
}

export interface ConciergeData {
  now: string; // サーバー基準の現在時刻(ISO)。デモでは仮想時刻
  area: string;
  coords: LatLng;
  sources: Sources;
  advice: Advice;
  agenda: AgendaItem[];
  spots: Spot[];
  shopping: ShoppingItem[];
  shoppingHint?: string;
  focusEventId?: string;
  stats?: { events: number; mails: number; calendars: number };
}

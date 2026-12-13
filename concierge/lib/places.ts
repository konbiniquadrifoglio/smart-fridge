import { cfg } from "./env";
import type { LatLng, Spot } from "./types";

const FIELDS = "places.id,places.displayName,places.websiteUri,places.googleMapsUri,places.reservable,places.currentOpeningHours.openNow,places.primaryTypeDisplayName";
interface P {
  id: string;
  displayName?: { text: string };
  websiteUri?: string;
  googleMapsUri?: string;
  reservable?: boolean;
  currentOpeningHours?: { openNow?: boolean };
  primaryTypeDisplayName?: { text: string };
}

async function call(path: string, body: object, fields = FIELDS): Promise<P[]> {
  const r = await fetch(`https://places.googleapis.com/v1/places:${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": cfg().mapsKey, "X-Goog-FieldMask": fields },
    body: JSON.stringify({ languageCode: "ja", ...body }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`places ${r.status}`);
  return ((await r.json()) as { places?: P[] }).places ?? [];
}
const circle = (c: LatLng, radius: number) => ({ circle: { center: { latitude: c.lat, longitude: c.lng }, radius } });
const host = (u?: string) => { try { return u ? new URL(u).host.replace(/^www\./, "") : undefined; } catch { return undefined; } };

const LABEL: Record<Spot["kind"], { reserve: string; plain: string }> = {
  cafe: { reserve: "席を予約する", plain: "公式サイトを見る" },
  parking: { reserve: "駐車場を予約する", plain: "駐車場の詳細を見る" },
  coworking: { reserve: "Web予約する", plain: "公式サイトを見る" },
  supermarket: { reserve: "公式サイトを見る", plain: "地図で見る" },
  drugstore: { reserve: "公式サイトを見る", plain: "地図で見る" },
};

function toSpot(p: P, kind: Spot["kind"], group: Spot["group"], extra: string): Spot {
  const url = p.websiteUri ?? p.googleMapsUri;
  const open = p.currentOpeningHours?.openNow;
  const note = [p.primaryTypeDisplayName?.text, open === true ? "営業中" : open === false ? "営業時間外" : undefined, extra].filter(Boolean).join(" ・ ");
  return {
    id: p.id,
    name: p.displayName?.text ?? "(名称不明)",
    kind,
    group,
    note,
    url,
    urlLabel: p.reservable || kind === "parking" ? LABEL[kind].reserve : LABEL[kind].plain,
    urlHost: host(url),
  };
}

/** 目的地周辺：カフェ・駐車場・コワーキング */
export async function destinationSpots(dest: LatLng): Promise<Spot[]> {
  const near = (types: string[]) => call("searchNearby", { includedTypes: types, maxResultCount: 2, rankPreference: "DISTANCE", locationRestriction: circle(dest, 400) });
  const [cafe, parking, cowork] = await Promise.all([
    near(["cafe"]),
    near(["parking"]),
    call("searchText", { textQuery: "コワーキングスペース シェアオフィス", maxResultCount: 2, locationBias: circle(dest, 600) }),
  ]);
  const out: Spot[] = [];
  if (cafe[0]) out.push(toSpot(cafe[0], "cafe", "destination", "打合せ前の時間調整に"));
  if (cowork[0]) out.push(toSpot(cowork[0], "coworking", "destination", "リモートワーク・空き時間用"));
  if (parking[0]) out.push(toSpot(parking[0], "parking", "destination", "車で行く場合に"));
  return out;
}

/** 現在地周辺：買い物リスト用のスーパー・ドラッグストア */
export async function groceryStops(here: LatLng, wantDrug: boolean): Promise<Spot[]> {
  const types = wantDrug ? ["supermarket", "drugstore"] : ["supermarket"];
  const ps = await call("searchNearby", { includedTypes: types, maxResultCount: 2, rankPreference: "DISTANCE", locationRestriction: circle(here, 700) });
  return ps.map((p, i) => toSpot(p, i === 0 ? "supermarket" : "drugstore", "home", "買い物リストの品が揃います"));
}

/** 現在地の最寄り駅名 */
export async function nearestStation(here: LatLng): Promise<string | undefined> {
  const ps = await call("searchNearby", { includedTypes: ["train_station", "subway_station"], maxResultCount: 1, rankPreference: "DISTANCE", locationRestriction: circle(here, 1500) }, "places.displayName");
  return ps[0]?.displayName?.text;
}

/** 逆ジオコーディング → 「練馬区・光が丘駅周辺」 */
export async function areaName(here: LatLng): Promise<string> {
  const key = cfg().mapsKey;
  const [geo, st] = await Promise.all([
    fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${here.lat},${here.lng}&language=ja&key=${key}`, { cache: "no-store" })
      .then((r) => r.json() as Promise<{ results?: { address_components: { long_name: string; types: string[] }[] }[] }>)
      .catch(() => null),
    nearestStation(here).catch(() => undefined),
  ]);
  const comp = geo?.results?.[0]?.address_components ?? [];
  const city = comp.find((c) => c.types.includes("locality"))?.long_name ?? comp.find((c) => c.types.includes("administrative_area_level_1"))?.long_name;
  return [city, st ? `${st}周辺` : undefined].filter(Boolean).join("・") || "現在地";
}

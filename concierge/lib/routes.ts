import { cfg } from "./env";
import { addMin, minutesBetween } from "./time";
import type { LatLng, RoutePlan, RouteStep } from "./types";

interface RStep {
  travelMode?: string;
  staticDuration?: string;
  transitDetails?: {
    stopDetails?: { departureStop?: { name?: string }; arrivalStop?: { name?: string }; departureTime?: string; arrivalTime?: string };
    transitLine?: { name?: string; nameShort?: string; vehicle?: { type?: string } };
  };
}

const secs = (d?: string) => (d ? Math.round(parseFloat(d) / 60) : 0);

/** Google Routes API（TRANSIT）。到着時刻から逆算して「出発リミット」を求める */
export async function planTransit(origin: LatLng, destAddress: string, arriveBy: Date, originLabel: string): Promise<RoutePlan | null> {
  const key = cfg().mapsKey;
  if (!key) return null;
  const r = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "routes.duration,routes.legs.endLocation,routes.legs.steps.travelMode,routes.legs.steps.staticDuration,routes.legs.steps.transitDetails",
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
      destination: { address: destAddress },
      travelMode: "TRANSIT",
      arrivalTime: arriveBy.toISOString(),
      languageCode: "ja-JP",
      regionCode: "JP",
    }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`routes ${r.status}`);
  const j = (await r.json()) as { routes?: { duration?: string; legs?: { endLocation?: { latLng?: { latitude: number; longitude: number } }; steps?: RStep[] }[] }[] };
  const leg = j.routes?.[0]?.legs?.[0];
  const raw = leg?.steps ?? [];
  if (!raw.length) return null;

  const firstT = raw.findIndex((s) => s.travelMode === "TRANSIT" && s.transitDetails?.stopDetails?.departureTime);
  let leading = 0;
  for (let i = 0; i < (firstT < 0 ? 0 : firstT); i++) leading += secs(raw[i].staticDuration);
  const total = secs(j.routes?.[0]?.duration);
  const departAt =
    firstT >= 0
      ? addMin(raw[firstT].transitDetails!.stopDetails!.departureTime!, -leading)
      : addMin(arriveBy, -total);

  const steps: RouteStep[] = [];
  let cursor = departAt;
  let prevName = originLabel;
  for (const s of raw) {
    const m = secs(s.staticDuration);
    if (s.travelMode === "TRANSIT" && s.transitDetails) {
      const sd = s.transitDetails.stopDetails ?? {};
      const line = s.transitDetails.transitLine;
      const start = sd.departureTime ?? cursor;
      const end = sd.arrivalTime ?? addMin(start, m);
      const bus = line?.vehicle?.type === "BUS";
      steps.push({ kind: bus ? "bus" : "train", from: sd.departureStop?.name, to: sd.arrivalStop?.name, line: line?.nameShort || line?.name, startAt: start, endAt: end, minutes: minutesBetween(start, end) });
      cursor = end;
      prevName = sd.arrivalStop?.name ?? prevName;
    } else if (m > 0) {
      const end = addMin(cursor, m);
      steps.push({ kind: "walk", from: prevName, minutes: m, startAt: cursor, endAt: end });
      cursor = end;
    }
  }
  // 徒歩ステップの行き先ラベル（次の乗車駅 / 最終目的地）
  steps.forEach((s, i) => {
    if (s.kind === "walk") {
      const next = steps[i + 1];
      s.to = next ? next.from : undefined;
    }
  });
  const trains = steps.filter((s) => s.kind !== "walk");
  const parts: string[] = [];
  trains.forEach((t, i) => {
    if (i > 0) parts.push(`${trains[i - 1].to ?? ""}乗換`);
    parts.push(t.line ?? "電車");
  });
  const arriveAt = steps.length ? steps[steps.length - 1].endAt : addMin(departAt, total);
  const e = leg?.endLocation?.latLng;
  return {
    steps,
    departAt,
    arriveAt,
    totalMinutes: minutesBetween(departAt, arriveAt),
    originLabel,
    destLabel: destAddress,
    lineSummary: parts.join(" → "),
    destStation: trains.length ? trains[trains.length - 1].to : undefined,
    dest: e ? { lat: e.latitude, lng: e.longitude } : undefined,
  };
}

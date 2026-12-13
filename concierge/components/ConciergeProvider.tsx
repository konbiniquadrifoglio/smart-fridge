"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ConciergeData } from "@/lib/types";

type Data = ConciergeData & { connected?: boolean };
interface Ctx {
  data: Data | null;
  loading: boolean;
  error: string | null;
  geoFallback: boolean;
  /** サーバー基準の「いま」(ms)。デモでは仮想時刻が1秒ずつ進む */
  now: number;
  refresh: () => void;
  toggleItem: (id: string) => void;
}
const C = createContext<Ctx | null>(null);
export const useConcierge = () => {
  const v = useContext(C);
  if (!v) throw new Error("ConciergeProvider missing");
  return v;
};

// 位置情報が使えない時の既定値（光が丘駅付近）
const FALLBACK = { lat: 35.7585, lng: 139.6313 };

export function ConciergeProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [geoFallback, setGeoFallback] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const clock = useRef({ base: Date.now(), at: Date.now() });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const pos = await new Promise<{ lat: number; lng: number } | null>((res) => {
      if (!navigator.geolocation) return res(null);
      navigator.geolocation.getCurrentPosition(
        (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => res(null),
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 },
      );
    });
    setGeoFallback(!pos);
    const { lat, lng } = pos ?? FALLBACK;
    try {
      const r = await fetch(`/api/concierge?lat=${lat}&lng=${lng}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as Data;
      clock.current = { base: Date.parse(d.now), at: Date.now() };
      setNow(Date.parse(d.now));
      setData(d);
    } catch {
      setError("データを取得できませんでした。電波の良い場所で更新してください。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const t = setInterval(() => setNow(clock.current.base + (Date.now() - clock.current.at)), 1000);
    return () => clearInterval(t);
  }, []);

  const toggleItem = useCallback((id: string) => {
    setData((d) => {
      if (!d) return d;
      const item = d.shopping.find((s) => s.id === id);
      if (!item) return d;
      const done = !item.done;
      fetch("/api/shopping", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, done }) })
        .then((r) => { if (!r.ok) throw new Error(); })
        .catch(() => setData((x) => x && { ...x, shopping: x.shopping.map((s) => (s.id === id ? { ...s, done: !done } : s)) }));
      return { ...d, shopping: d.shopping.map((s) => (s.id === id ? { ...s, done } : s)) };
    });
  }, []);

  return <C.Provider value={{ data, loading, error, geoFallback, now, refresh: load, toggleItem }}>{children}</C.Provider>;
}

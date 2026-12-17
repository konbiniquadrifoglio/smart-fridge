// next/navigation の最小代替（ハッシュルーター）。静的デモ用。
import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const snapshot = () => window.location.hash.replace(/^#/, "") || "/";

export function usePathname(): string {
  return useSyncExternalStore(subscribe, snapshot, () => "/");
}
export function useRouter() {
  return {
    push: (p: string) => { window.location.hash = p; },
    replace: (p: string) => { window.location.replace("#" + p); },
    back: () => window.history.back(),
  };
}
export function useParams<T extends Record<string, string>>(): T {
  const p = usePathname();
  const m = p.match(/^\/dispatches\/([^/]+)$/);
  return { id: m?.[1] ?? "" } as unknown as T;
}

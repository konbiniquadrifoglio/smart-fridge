// next/navigation の最小代替。静的デモ用。
//  既定: ハッシュルーター（GitHub Pages 向け・戻るボタン対応）
//  MEMORY_ROUTER=1: メモリ上のルーター（Claudeアーティファクト等 #/path が使えない環境向け）
import { useSyncExternalStore } from "react";

declare const __MEMORY_ROUTER__: boolean;
const listeners = new Set<() => void>();
let mem = "/";

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  if (!__MEMORY_ROUTER__) window.addEventListener("hashchange", cb);
  return () => {
    listeners.delete(cb);
    if (!__MEMORY_ROUTER__) window.removeEventListener("hashchange", cb);
  };
};
const snapshot = () => (__MEMORY_ROUTER__ ? mem : window.location.hash.replace(/^#/, "") || "/");
function go(p: string) {
  if (__MEMORY_ROUTER__) {
    mem = p;
    listeners.forEach((l) => l());
  } else window.location.hash = p;
}

export const navigate = go;
export function usePathname(): string {
  return useSyncExternalStore(subscribe, snapshot, () => "/");
}
export function useRouter() {
  return { push: go, replace: go, back: () => (__MEMORY_ROUTER__ ? go("/") : window.history.back()) };
}
export function useParams<T extends Record<string, string>>(): T {
  const p = usePathname();
  const m = p.match(/^\/dispatches\/([^/]+)$/);
  return { id: m?.[1] ?? "" } as unknown as T;
}

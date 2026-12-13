"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MapPin, Route, Settings, ShoppingCart } from "lucide-react";

const tabs = [
  { href: "/", icon: Home, label: "ホーム" },
  { href: "/navi", icon: Route, label: "移動ナビ" },
  { href: "/shopping", icon: ShoppingCart, label: "買い物" },
  { href: "/spots", icon: MapPin, label: "スポット" },
  { href: "/settings", icon: Settings, label: "設定" },
];

export function TabBar() {
  const p = usePathname();
  return (
    <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-slate-200 bg-white/95 backdrop-blur safe-bottom">
      <ul className="flex">
        {tabs.map(({ href, icon: I, label }) => {
          const on = href === "/" ? p === "/" : p.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-label={label} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${on ? "text-brand-600" : "text-slate-400"}`}>
                <I size={22} strokeWidth={on ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

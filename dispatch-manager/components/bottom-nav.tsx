"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, HardHat, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "手配ボード", icon: ClipboardList },
  { href: "/calendar", label: "カレンダー", icon: CalendarDays },
  { href: "/workers", label: "職人一覧", icon: HardHat },
  { href: "/settings", label: "設定", icon: Settings },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur pb-safe">
      <ul className="mx-auto grid max-w-[480px] grid-cols-4">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" || path.startsWith("/dispatches") : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn("flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold", active ? "text-indigo-600" : "text-slate-400")}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DEMO } from "@/lib/demo";
import { BottomNav } from "@/components/bottom-nav";

export const metadata: Metadata = {
  title: "現場手配マネージャー",
  description: "建築現場の手配漏れを防ぐ",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "手配", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#4F46E5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="min-h-dvh bg-canvas font-sans text-slate-700 antialiased">
        {DEMO && <div className="bg-amber-400 py-1 text-center text-[11px] font-bold text-amber-950 pt-safe">DEMO版：サンプルデータ・この端末内のみ保存</div>}
        <div className="mx-auto min-h-dvh max-w-[480px] pb-24">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}

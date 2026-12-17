import type { Metadata, Viewport } from "next";
import "./globals.css";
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
        <div className="mx-auto min-h-dvh max-w-[480px] pb-24">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}

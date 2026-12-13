import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ConciergeProvider } from "@/components/ConciergeProvider";
import { PlanProvider } from "@/components/PlanProvider";
import { AppShell } from "@/components/AppShell";
import { SwRegister } from "@/components/SwRegister";

export const metadata: Metadata = {
  title: "AIコンシェルジュ",
  description: "現在地・予定・メール・買い物リストを統合する先回りコンシェルジュ",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "コンシェルジュ", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#1F3D36", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* 冷蔵庫管理アプリと同じフォント（Klee One） */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Klee+One:wght@400;600&display=swap" rel="stylesheet" />
      </head>
      <body className="font-sans antialiased">
        <ConciergeProvider>
          <PlanProvider>
            <AppShell>{children}</AppShell>
          </PlanProvider>
        </ConciergeProvider>
        <SwRegister />
      </body>
    </html>
  );
}

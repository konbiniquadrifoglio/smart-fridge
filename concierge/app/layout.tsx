import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ConciergeProvider } from "@/components/ConciergeProvider";
import { SwRegister } from "@/components/SwRegister";
import { TabBar } from "@/components/TabBar";

export const metadata: Metadata = {
  title: "AIコンシェルジュ",
  description: "現在地・予定・メール・買い物リストを統合する先回りコンシェルジュ",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "コンシェルジュ", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#3b6be0", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="font-sans antialiased">
        <ConciergeProvider>
          <div className="relative mx-auto min-h-dvh w-full max-w-md bg-[#f6f8fc] pb-24 shadow-[0_0_40px_rgba(30,50,90,0.08)]">{children}</div>
          <TabBar />
        </ConciergeProvider>
        <SwRegister />
      </body>
    </html>
  );
}

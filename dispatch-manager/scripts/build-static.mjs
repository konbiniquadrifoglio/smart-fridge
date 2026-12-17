// 静的デモ（サーバー不要・1枚のHTML）をビルドする。   npm run build:static  →  ../docs/dispatch/
// Next のルーターをハッシュルーターに差し替え、デモモード（サンプルデータ＋擬似AI）で束ねる。
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const memory = process.argv.includes("--memory"); // アーティファクト用（メモリルーター）
const outArg = process.argv.slice(2).find((a) => !a.startsWith("--"));
const out = path.resolve(outArg ?? (memory ? path.join(root, "dist-artifact") : path.join(root, "../docs/dispatch")));
const work = path.join(root, ".build-tmp");
mkdirSync(out, { recursive: true });
mkdirSync(work, { recursive: true });

const entry = path.join(work, "entry.tsx");
writeFileSync(
  entry,
  `import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import Board from "@/app/page";
import Calendar from "@/app/calendar/page";
import Workers from "@/app/workers/page";
import Settings from "@/app/settings/page";
import NewDispatch from "@/app/dispatches/new/page";
import EditDispatch from "@/app/dispatches/[id]/page";

function Router() {
  const p = usePathname();
  useEffect(() => { window.scrollTo(0, 0); }, [p]);
  if (p === "/calendar") return <Calendar />;
  if (p === "/workers") return <Workers />;
  if (p === "/settings") return <Settings />;
  if (p === "/dispatches/new") return <NewDispatch />;
  if (p.startsWith("/dispatches/")) return <EditDispatch key={p} />;
  return <Board />;
}
function App() {
  return (
    <>
      <div className="bg-amber-400 py-1 text-center text-[11px] font-bold text-amber-950 pt-safe">DEMO版：サンプルデータ・この端末内のみ保存</div>
      <div className="mx-auto min-h-dvh max-w-[480px] pb-24"><Router /></div>
      <BottomNav />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);`,
);

const swap = {
  name: "swap-next",
  setup(b) {
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: path.join(root, "scripts/static/navigation.ts") }));
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: path.join(root, "scripts/static/link.tsx") }));
  },
};

await build({
  entryPoints: [entry],
  outfile: path.join(work, "app.js"),
  bundle: true, minify: true, format: "iife", jsx: "automatic",
  tsconfig: path.join(root, "tsconfig.json"),
  nodePaths: [path.join(root, "node_modules")],
  define: {
    "process.env.NODE_ENV": '"production"',
    __MEMORY_ROUTER__: String(memory),
    "process.env.NEXT_PUBLIC_DEMO": '"1"',
    "process.env.NEXT_PUBLIC_SUPABASE_URL": "undefined",
    "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": "undefined",
  },
  plugins: [swap],
});

writeFileSync(path.join(work, "in.css"), readFileSync(path.join(root, "app/globals.css"), "utf8"));
execFileSync("npx", ["tailwindcss", "-c", path.join(root, "tailwind.config.ts"), "-i", path.join(work, "in.css"), "-o", path.join(work, "app.css"), "--minify"], { cwd: root, stdio: "ignore" });

const css = readFileSync(path.join(work, "app.css"), "utf8");
const js = readFileSync(path.join(work, "app.js"), "utf8").replaceAll("</script", "<\\/script");

writeFileSync(
  path.join(out, "index.html"),
  `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>現場手配マネージャー（デモ）</title>
<meta name="claude:search" content="建築現場の手配漏れを防ぐスマホ向けの手配管理アプリのデモ。LINE・メール・SMSの依頼文から現場・日時・駐車場・材料を読み取って案件登録し、未手配・調整中・手配済のステータスを色で管理、作業日が近い未手配案件を警告する。手配ボード、カレンダー、職人一覧の3画面。インディゴを基調にしたライトモードの業務アプリ風デザイン。サンプルデータ入り。">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#4F46E5">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="手配">
<style>${css}</style>
</head>
<body class="min-h-dvh bg-canvas font-sans text-slate-700 antialiased">
<div id="root"></div>
<script>${js}</script>
</body>
</html>`,
);
if (!memory) for (const f of ["icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"]) copyFileSync(path.join(root, "public", f), path.join(out, f));
if (!memory) writeFileSync(
  path.join(out, "manifest.webmanifest"),
  JSON.stringify({
    name: "現場手配マネージャー", short_name: "手配", description: "建築現場の手配漏れを防ぐ（デモ）",
    start_url: "./", scope: "./", display: "standalone", orientation: "portrait", background_color: "#F8FAFC", theme_color: "#4F46E5", lang: "ja",
    icons: [
      { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, null, 2),
);
rmSync(work, { recursive: true, force: true });
console.log("built", path.join(out, "index.html"));

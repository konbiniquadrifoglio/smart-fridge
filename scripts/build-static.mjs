// 静的サイト（サーバー不要・1枚のHTML）をビルドする。
//   node scripts/build-static.mjs pages    docs            … GitHub Pages 用（ログイン不要。共有=Supabase、AI=ブラウザからGemini）
//   node scripts/build-static.mjs artifact dist-artifact   … Claudeアーティファクト用（共有=claudeのdb、AI=claudeのsample）
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [target = "pages", outArg] = process.argv.slice(2);
if (!["pages", "artifact"].includes(target)) throw new Error("target は pages か artifact");
const root = path.resolve(import.meta.dirname, "..");
const out = path.resolve(outArg ?? (target === "pages" ? path.join(root, "docs") : path.join(root, "dist-artifact")));
const work = path.join(out, target === "pages" ? "../.build-tmp" : "work");
mkdirSync(out, { recursive: true });
mkdirSync(work, { recursive: true });

const entry = path.join(work, "entry.tsx");
writeFileSync(
  entry,
  `import { createRoot } from "react-dom/client";
import { StoreProvider } from "@/lib/store";
import { ToastProvider } from "@/components/Toasts";
import AppShell from "@/components/AppShell";
createRoot(document.getElementById("root")!).render(<StoreProvider><ToastProvider><AppShell /></ToastProvider></StoreProvider>);`
);

const swap = {
  name: "swap-backends",
  setup(b) {
    if (target === "artifact") b.onResolve({ filter: /^\.\/remote$/ }, () => ({ path: path.join(root, "lib/remote-artifact.ts") }));
    b.onResolve({ filter: /^@\/lib\/analyze$/ }, () => ({
      path: path.join(root, target === "artifact" ? "lib/analyze-artifact.ts" : "lib/analyze-browser.ts"),
    }));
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
    "process.env.SF_TARGET": JSON.stringify(target),
    "process.env.NEXT_PUBLIC_SUPABASE_URL": "undefined",
    "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": "undefined",
  },
  plugins: [swap],
});

const extra = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/@tailwind[^;]*;/g, "");
writeFileSync(path.join(work, "in.css"), `@tailwind base;@tailwind components;@tailwind utilities;\n${extra}`);
execFileSync("npx", ["tailwindcss", "-c", path.join(root, "tailwind.config.ts"), "-i", path.join(work, "in.css"), "-o", path.join(work, "app.css"), "--minify"], { cwd: root, stdio: "ignore" });

const css = readFileSync(path.join(work, "app.css"), "utf8");
const js = readFileSync(path.join(work, "app.js"), "utf8").replaceAll("</script", "<\\/script");

const search =
  target === "artifact"
    ? `<meta name="claude:search" content="家族で使える冷蔵庫の在庫管理と共有買い物リストのスマホ向けウェブアプリ。賞味期限が近い食材を赤・黄色で警告し、家族の誰かが買い物リストに追加・購入したり、冷蔵庫の中身を変えると全員に通知が出る。商品名と賞味期限の写真2枚をAIが読み取って登録できる。深い緑とゴールドを基調にした、手書き風フォントの上品なデザイン。">\n`
    : "";
const pwa =
  target === "pages"
    ? `<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="冷蔵庫">\n`
    : "";

writeFileSync(
  path.join(out, "index.html"),
  `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>みんなの冷蔵庫</title>
${search}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1F3D36">
${pwa}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Klee+One:wght@400;600&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body class="font-sans antialiased">
<div id="root"></div>
<script>${js}</script>
</body>
</html>`
);

if (target === "pages") {
  for (const f of ["sw.js", "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"]) copyFileSync(path.join(root, "public", f), path.join(out, f));
  writeFileSync(
    path.join(out, "manifest.webmanifest"),
    JSON.stringify(
      {
        name: "みんなの冷蔵庫", short_name: "冷蔵庫", description: "家族で使えるスマート冷蔵庫＆共有買い物リスト",
        start_url: "./", scope: "./", display: "standalone", background_color: "#F6F5F1", theme_color: "#1F3D36",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      null,
      2
    )
  );
  writeFileSync(path.join(out, ".nojekyll"), "");
}
console.log("built", path.join(out, "index.html"));

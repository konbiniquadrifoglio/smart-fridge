// アーティファクト版（1枚のHTML）をビルドする: node scripts/build-artifact.mjs [出力フォルダ]
// ・保存先: Supabase → claude の共有DB(db)   ・写真解析: Gemini API → claude の画像認識(sample)
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "dist-artifact"));
mkdirSync(out, { recursive: true });

const entry = path.join(out, "entry.tsx");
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
    b.onResolve({ filter: /^\.\/remote$/ }, () => ({ path: path.join(root, "lib/remote-artifact.ts") }));
    b.onResolve({ filter: /^@\/lib\/analyze$/ }, () => ({ path: path.join(root, "lib/analyze-artifact.ts") }));
  },
};

await build({
  entryPoints: [entry],
  outfile: path.join(out, "app.js"),
  bundle: true, minify: true, format: "iife", jsx: "automatic",
  tsconfig: path.join(root, "tsconfig.json"),
  nodePaths: [path.join(root, "node_modules")],
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_SUPABASE_URL": "undefined",
    "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": "undefined",
  },
  plugins: [swap],
});

const extra = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/@tailwind[^;]*;/g, "");
writeFileSync(path.join(out, "in.css"), `@tailwind base;@tailwind components;@tailwind utilities;\n${extra}`);
execFileSync("npx", ["tailwindcss", "-c", path.join(root, "tailwind.config.ts"), "-i", path.join(out, "in.css"), "-o", path.join(out, "app.css"), "--minify"], { cwd: root, stdio: "ignore" });

const css = readFileSync(path.join(out, "app.css"), "utf8");
const js = readFileSync(path.join(out, "app.js"), "utf8").replaceAll("</script", "<\\/script");
writeFileSync(
  path.join(out, "index.html"),
  `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>みんなの冷蔵庫</title>
<meta name="claude:search" content="家族で使える冷蔵庫の在庫管理と共有買い物リストのスマホ向けウェブアプリ。賞味期限が近い食材を赤・黄色で警告し、買い物リストにチェックすると誰が何を買ったか家族全員に通知が出る。食材の写真をAIが認識して一括登録できる。オフホワイトと緑を基調にした、大きな文字のキッチン風デザイン。">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#4A8230">
<style>${css}</style>
</head>
<body class="font-sans antialiased">
<div id="root"></div>
<script>${js}</script>
</body>
</html>`
);
console.log("built", path.join(out, "index.html"));

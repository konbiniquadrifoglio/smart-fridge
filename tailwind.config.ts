import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#F6F5F1",
        // 深い緑（在庫くんと同系統）
        leaf: { 50: "#EEF3F0", 100: "#DBE7E1", 500: "#1F6B55", 600: "#1F3D36", 700: "#162C27" },
        gold: { DEFAULT: "#B8934A", light: "#D8BF86", dark: "#7A5A1C" },
      },
      fontFamily: {
        sans: ['"Klee One"', '"Hiragino Maru Gothic ProN"', '"Hiragino Sans"', '"Noto Sans JP"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;

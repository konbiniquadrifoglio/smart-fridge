import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ink: "#1a2233", brand: { 50: "#eef3ff", 100: "#dbe6ff", 500: "#3b6be0", 600: "#2d57c4", 700: "#2347a3" } },
      fontFamily: { sans: ['"Hiragino Sans"', '"Hiragino Kaku Gothic ProN"', '"Noto Sans JP"', "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
} satisfies Config;

import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        brand: { DEFAULT: "#4F46E5", dark: "#4338CA", soft: "#EEF2FF" },
      },
      fontFamily: {
        sans: ['"Hiragino Sans"', '"Hiragino Kaku Gothic ProN"', '"Noto Sans JP"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;

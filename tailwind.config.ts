import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#FBF9F4",
        leaf: { 50: "#F1F7EC", 100: "#DDEBD2", 500: "#5B9A3C", 600: "#4A8230", 700: "#3B6A27" },
      },
      fontFamily: { sans: ['"Hiragino Sans"', '"Noto Sans JP"', '"Yu Gothic"', "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
} satisfies Config;

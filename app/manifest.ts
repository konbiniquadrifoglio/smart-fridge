import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "みんなの冷蔵庫",
    short_name: "冷蔵庫",
    description: "家族で使えるスマート冷蔵庫＆共有買い物リスト",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF9F4",
    theme_color: "#4A8230",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}

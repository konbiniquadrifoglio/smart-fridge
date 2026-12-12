import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "みんなの冷蔵庫",
    short_name: "冷蔵庫",
    description: "家族で使えるスマート冷蔵庫＆共有買い物リスト",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F5F1",
    theme_color: "#1F3D36",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MOSIS 모의고사 분석",
    short_name: "MOSIS",
    description: "점수와 풀이 시간을 실제 기록으로 분석하는 모바일 앱",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f1",
    theme_color: "#215c3a",
    orientation: "portrait-primary",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

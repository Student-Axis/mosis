import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/components/app-provider";
import { AppShell } from "@/components/app-shell";
import { PwaRegister } from "@/components/pwa-register";

export const metadata: Metadata = {
  title: "MOSIS | 모의고사 분석",
  description: "점수, 풀이 시간, 일관성, 목표 달성률을 실제 기록으로 분석하는 모바일 대시보드",
  applicationName: "MOSIS",
  appleWebApp: { capable: true, title: "MOSIS", statusBarStyle: "black-translucent" },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#f4f6f1",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><PwaRegister /><AppProvider><AppShell>{children}</AppShell></AppProvider></body></html>;
}

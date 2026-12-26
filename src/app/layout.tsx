import type { Metadata } from "next";
import "./globals.css";
import { QaProvider } from "@/lib/data/QaContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "Whitescan QA",
  description: "화이트스캔 웹서비스 QA 및 사이트 장애일지 관리",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-[#f8fafc] text-slate-950">
        <QaProvider>
          <AppShell>{children}</AppShell>
        </QaProvider>
      </body>
    </html>
  );
}

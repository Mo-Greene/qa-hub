import type { Metadata } from "next";
import "./globals.css";
import { QaProvider } from "@/lib/data/QaContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "QA Hub",
  description: "사내 웹서비스 QA 및 전사이트 장애일지 관리",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <QaProvider>
          <AppShell>{children}</AppShell>
        </QaProvider>
      </body>
    </html>
  );
}

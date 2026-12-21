import type { Metadata } from "next";
import "./globals.css";
import { QaProvider } from "@/lib/data/QaContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "QA Hub · 사내 웹서비스 QA 플랫폼",
  description:
    "직군별(UI/UX·개발·데이터분석·데이터엔지니어링·사업관리) 웹서비스 QA 체크리스트, Jira 스타일 이슈 트래킹, 자동화 QA 및 AI 어시스턴트 플랫폼",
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

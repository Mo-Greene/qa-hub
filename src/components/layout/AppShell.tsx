"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckSquare,
  Cloud,
  FolderKanban,
  HardDrive,
  History,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Siren,
  X,
} from "lucide-react";
import { DEMO_PERSONAS, useQa } from "@/lib/data/QaContext";

const SIDEBAR_STORAGE_KEY = "qa_hub_sidebar_collapsed_v1";

const QA_NAV_ITEMS = [
  { href: "/projects", label: "QA 이슈 (프로젝트·배포)", icon: FolderKanban },
  { href: "/templates", label: "QA 팀별 템플릿", icon: CheckSquare },
];

const INCIDENT_NAV_ITEMS = [
  { href: "/incidents", label: "사이트 장애일지", icon: Siren },
  { href: "/logs", label: "작업 로그", icon: History },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [onboardingTeamCode, setOnboardingTeamCode] = useState("");
  const [savingTeam, setSavingTeam] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setSidebarCollapsed(
      window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1"
    );
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      }
      return next;
    });
  };
  const {
    mode,
    loading,
    user,
    teams,
    currentTeam,
    isDevAdmin,
    needsTeamSelection,
    setDemoPersona,
    updateMyTeam,
    signOut,
    resetDemoData,
  } = useQa();

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const renderSidebarContent = (collapsed: boolean) => (
    <>
      <div
        className={`flex h-13 items-center border-b border-zinc-200/80 ${
          collapsed ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <Link
          href="/"
          title="Whitescan QA 대시보드"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2 overflow-hidden rounded-md transition-opacity hover:opacity-85"
        >
          <Image
            src="/whitescan-symbol.png"
            alt="Whitescan"
            width={24}
            height={24}
            priority
            className="h-6 w-6 shrink-0 object-contain"
          />
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[14px] font-bold tracking-tight text-slate-900">
                Whitescan
              </span>
              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-blue-700 ring-1 ring-blue-200/80">
                QA
              </span>
            </div>
          )}
        </Link>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 md:hidden"
            aria-label="메뉴 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className={`flex-1 py-3 ${collapsed ? "px-2" : "px-2.5"}`}>
        <div className="space-y-0.5">
          {QA_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center rounded-md py-2 text-[13px] font-medium transition-colors ${
                  collapsed ? "justify-center px-2" : "justify-between px-2.5"
                } ${
                  active
                    ? "bg-white text-blue-700 shadow-[0_1px_2px_rgba(20,71,230,0.08)] ring-1 ring-blue-200/80"
                    : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-950"
                }`}
              >
                <span className="flex items-center gap-2.5 overflow-hidden">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-blue-700" : "text-slate-400"
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="my-2.5 border-t border-zinc-200/80" />

        <div className="space-y-0.5">
          {INCIDENT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center rounded-md py-2 text-[13px] font-medium transition-colors ${
                  collapsed ? "justify-center px-2" : "justify-between px-2.5"
                } ${
                  active
                    ? "bg-white text-blue-700 shadow-[0_1px_2px_rgba(20,71,230,0.08)] ring-1 ring-blue-200/80"
                    : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-950"
                }`}
              >
                <span className="flex items-center gap-2.5 overflow-hidden">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-blue-700" : "text-slate-400"
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* 연결 모드 상태 */}
      <div className={`border-t border-zinc-200/80 ${collapsed ? "p-2" : "p-3"}`}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-1.5">
            <div
              title={
                mode === "supabase" ? "클라우드 DB 연결됨" : "로컬 저장 모드"
              }
              className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600"
            >
              {mode === "supabase" ? (
                <Cloud className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <HardDrive className="h-3.5 w-3.5 text-zinc-500" />
              )}
            </div>
            {mode === "demo" && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("로컬 데이터를 초기화할까요?")) {
                    resetDemoData();
                  }
                }}
                title="로컬 데이터 초기화"
                className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-zinc-200/90 bg-white px-3 py-2.5 text-xs text-zinc-600">
            <div className="flex items-center justify-between font-medium text-zinc-800">
              <span className="flex items-center gap-1.5">
                {mode === "supabase" ? (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    클라우드 DB
                  </>
                ) : (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
                    로컬 모드
                  </>
                )}
              </span>
              {mode === "demo" && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("로컬 데이터를 초기화할까요?")) {
                      resetDemoData();
                    }
                  }}
                  title="로컬 데이터 초기화"
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              {mode === "supabase"
                ? "Supabase 실시간 동기화"
                : "브라우저 로컬 저장 중"}
            </p>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-[#f8fafc]">
      {/* 데스크톱 좌측 콰이어트 사이드바 */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200/90 bg-[#f1f5f9] transition-all duration-200 md:flex ${
          sidebarCollapsed ? "w-[60px]" : "w-56 lg:w-60"
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* 좁은 화면 슬라이드 사이드바 */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 flex bg-slate-950/30 md:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-60 flex-col border-r border-slate-200/90 bg-[#f1f5f9] shadow-xl"
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* 우측 본문 영역 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-zinc-500">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 md:hidden"
              aria-label="메뉴 열기"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              title={sidebarCollapsed ? "좌측 메뉴 펼치기" : "좌측 메뉴 접기"}
              className="hidden shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900 md:inline-flex"
              aria-label={sidebarCollapsed ? "좌측 메뉴 펼치기" : "좌측 메뉴 접기"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            {currentTeam && (
              <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 truncate rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-semibold text-zinc-800 whitespace-nowrap">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: currentTeam.color }}
                />
                <span className="truncate">
                  {isDevAdmin
                    ? `${currentTeam.name} · 통합 관리`
                    : `${currentTeam.name}`}
                </span>
              </span>
            )}
            <span className="hidden truncate text-zinc-400 xl:inline">
              {pathname.startsWith("/incidents")
                ? "전 팀원 공용 장애일지"
                : isDevAdmin
                ? "전체 팀 QA 조회·관리"
                : "소속 팀 QA 표시"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {mode === "demo" ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden whitespace-nowrap text-xs text-zinc-400 lg:inline">
                  계정:
                </span>
                <select
                  value={user.id}
                  onChange={(e) => {
                    const found = DEMO_PERSONAS.find(
                      (p) => p.id === e.target.value
                    );
                    if (found) {
                      setDemoPersona(found);
                      if (pathname.includes("/cycles/")) {
                        router.push("/projects");
                      }
                    }
                  }}
                  aria-label="팀 계정 전환"
                  className="max-w-[165px] truncate rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 outline-none hover:border-zinc-300 focus:border-zinc-900"
                >
                  {DEMO_PERSONAS.map((persona) => (
                    <option key={persona.id} value={persona.id}>
                      {persona.full_name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                {teams.length > 0 && (
                  <select
                    value={user.team_code ?? currentTeam?.code ?? ""}
                    onChange={(e) => {
                      updateMyTeam(e.target.value).catch(() => undefined);
                    }}
                    aria-label="내 소속 팀 선택"
                    className="max-w-[130px] truncate rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700 outline-none focus:border-zinc-900"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.code}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">
                  {user.full_name.slice(0, 1)}
                </div>
                <div className="hidden text-right md:block">
                  <div className="max-w-[140px] truncate font-medium text-zinc-800">
                    {user.full_name}
                  </div>
                  <div className="max-w-[140px] truncate text-[11px] text-zinc-400">
                    {user.email}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={signOut}
              title={mode === "demo" ? "로그인 화면" : "로그아웃"}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {mode === "demo" ? "로그인" : "로그아웃"}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-7">
          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-zinc-400">
              불러오는 중...
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Supabase 최초 로그인 시 소속 팀 선택 모달 */}
      {needsTeamSelection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-zinc-950">소속 팀 선택</h2>
            <p className="mt-1 text-xs text-zinc-500">
              {user.full_name} ({user.email}) 계정의 소속 팀을 선택해 주세요.
              선택 후 상단에서 언제든 변경할 수 있습니다.
            </p>
            <div className="mt-4 space-y-1.5">
              {teams.map((t) => {
                const selected =
                  (onboardingTeamCode || teams[0]?.code) === t.code;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOnboardingTeamCode(t.code)}
                    className={`flex w-full items-center justify-between rounded-md border px-3.5 py-2.5 text-left text-xs transition ${
                      selected
                        ? "border-blue-600 bg-blue-50/70 text-blue-700"
                        : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                      {t.name}
                    </span>
                    <span className="text-[11px] text-zinc-400">{t.code}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={savingTeam}
              onClick={async () => {
                const code = onboardingTeamCode || teams[0]?.code;
                if (!code) return;
                setSavingTeam(true);
                try {
                  await updateMyTeam(code);
                } finally {
                  setSavingTeam(false);
                }
              }}
              className="mt-5 w-full rounded-md bg-blue-700 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {savingTeam ? "저장 중..." : "선택 완료"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

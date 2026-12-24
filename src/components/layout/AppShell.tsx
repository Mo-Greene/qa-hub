"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckSquare,
  Cloud,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ShieldCheck,
  Siren,
  Sparkles,
  X,
} from "lucide-react";
import { DEMO_PERSONAS, useQa } from "@/lib/data/QaContext";

const SIDEBAR_STORAGE_KEY = "qa_hub_sidebar_collapsed_v1";

const NAV_ITEMS = [
  { href: "/", label: "QA 대시보드", icon: LayoutDashboard },
  { href: "/projects", label: "QA 이슈 (프로젝트·배포)", icon: FolderKanban },
  { href: "/templates", label: "팀별 표준 템플릿", icon: CheckSquare },
  { href: "/incidents", label: "전사이트 장애일지", icon: Siren },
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
        className={`flex items-center border-b border-slate-100 py-4 ${
          collapsed ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20">
            <ShieldCheck className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-tight text-slate-900">
                  QA Hub
                </span>
                <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200/60">
                  QA
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                사내 QA 관리
              </p>
            </div>
          )}
        </div>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 md:hidden"
            aria-label="메뉴 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className={`flex-1 space-y-1 py-4 ${collapsed ? "px-2" : "px-3"}`}>
        {NAV_ITEMS.map((item) => {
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
              className={`flex items-center rounded-xl py-2.5 text-sm font-semibold transition-all ${
                collapsed ? "justify-center px-2" : "justify-between px-3"
              } ${
                active
                  ? "bg-indigo-50/90 text-indigo-700 shadow-2xs ring-1 ring-indigo-200/70"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-2.5 overflow-hidden">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-indigo-600" : "text-slate-400"
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* 연결 모드 상태 카드 */}
      <div className={`border-t border-slate-100 ${collapsed ? "p-2" : "p-3"}`}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <div
              title={
                mode === "supabase" ? "Supabase 클라우드" : "로컬 데모 모드"
              }
              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                mode === "supabase"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                  : "border-amber-200 bg-amber-50 text-amber-600"
              }`}
            >
              {mode === "supabase" ? (
                <Cloud className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
            </div>
            {mode === "demo" && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm("로컬 데이터를 초기화할까요?")
                  ) {
                    resetDemoData();
                  }
                }}
                title="로컬 데이터 초기화"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-700 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div
            className={`rounded-xl border p-3 text-xs ${
              mode === "supabase"
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                : "border-amber-200 bg-amber-50/70 text-amber-900"
            }`}
          >
            <div className="flex items-center justify-between font-semibold">
              <span className="flex items-center gap-1.5">
                {mode === "supabase" ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-emerald-600" />
                    Supabase 클라우드
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    로컬 데모 모드
                  </>
                )}
              </span>
              {mode === "demo" && (
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm("로컬 데이터를 초기화할까요?")
                    ) {
                      resetDemoData();
                    }
                  }}
                  title="로컬 데이터 초기화"
                  className="rounded p-1 text-amber-700 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed opacity-85">
              {mode === "supabase"
                ? "클라우드 DB 연결됨"
                : "로컬 브라우저에 저장됩니다."}
            </p>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen">
      {/* 데스크톱 좌측 사이드바 (접기/펼치기 지원) */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur transition-all duration-200 md:flex ${
          sidebarCollapsed ? "w-[68px]" : "w-56 lg:w-64"
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* 좁은 화면(모바일 / IDE 사이드 브라우저) 슬라이드 사이드바 */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 flex bg-slate-900/40 backdrop-blur-xs md:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-64 flex-col bg-white shadow-2xl"
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* 우측 본문 영역 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-2 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 md:hidden"
              aria-label="메뉴 열기"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              title={sidebarCollapsed ? "좌측 메뉴 펼치기" : "좌측 메뉴 접기"}
              className="hidden shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600 md:inline-flex"
              aria-label={sidebarCollapsed ? "좌측 메뉴 펼치기" : "좌측 메뉴 접기"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            {currentTeam && (
              <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-800 whitespace-nowrap">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: currentTeam.color }}
                />
                <span className="truncate">
                  {isDevAdmin
                    ? `${currentTeam.name} · 통합 관리`
                    : `${currentTeam.name} 전용`}
                </span>
              </span>
            )}
            <span className="hidden truncate text-slate-400 xl:inline">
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
                <span className="hidden whitespace-nowrap text-xs text-slate-500 lg:inline">
                  팀 전환:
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
                  className="max-w-[165px] truncate rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 outline-none focus:border-indigo-500"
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
                    className="max-w-[130px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.code}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">
                  {user.full_name.slice(0, 1)}
                </div>
                <div className="hidden text-right md:block">
                  <div className="max-w-[140px] truncate font-medium text-slate-800">
                    {user.full_name}
                  </div>
                  <div className="max-w-[140px] truncate text-[11px] text-slate-400">
                    {user.email}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={signOut}
              title={mode === "demo" ? "로그인 화면" : "로그아웃"}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {mode === "demo" ? "로그인 화면" : "로그아웃"}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              불러오는 중...
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Supabase 최초 로그인 시 소속 팀 선택 모달 */}
      {needsTeamSelection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-base font-bold text-slate-900">소속 팀 선택</h2>
            <p className="mt-1 text-xs text-slate-500">
              {user.full_name} ({user.email}) 계정의 소속 팀을 선택해 주세요.
              선택 후 상단에서 언제든 변경할 수 있습니다.
            </p>
            <div className="mt-4 space-y-2">
              {teams.map((t) => {
                const selected =
                  (onboardingTeamCode || teams[0]?.code) === t.code;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOnboardingTeamCode(t.code)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      selected
                        ? "border-indigo-500 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                      {t.name}
                    </span>
                    <span className="text-[11px] text-slate-400">{t.code}</span>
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
              className="mt-5 w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingTeam ? "저장 중..." : "선택 완료"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
